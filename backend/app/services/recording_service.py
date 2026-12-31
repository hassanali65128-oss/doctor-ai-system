"""Local open-source audio transcription."""

import os
import logging
from functools import lru_cache
from pathlib import Path

logger = logging.getLogger(__name__)

_AUDIO_MIME_TYPES = {
    ".aac": "audio/aac",
    ".flac": "audio/flac",
    ".m4a": "audio/mp4",
    ".mp3": "audio/mpeg",
    ".mp4": "audio/mp4",
    ".ogg": "audio/ogg",
    ".wav": "audio/wav",
    ".webm": "audio/webm",
}


@lru_cache(maxsize=2)
def _load_model(model_name: str):
    from faster_whisper import WhisperModel

    return WhisperModel(model_name, device="cpu", compute_type="int8")


def transcribe_audio_locally(file_path: str) -> tuple[str, str | None]:
    """Transcribe an audio file with faster-whisper on the local machine.

    The model is downloaded from its public repository on first use. Audio is
    processed locally and is not sent to a paid AI API.
    """
    path = Path(file_path).resolve()
    if not path.is_file():
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="Audio file not found on this server")

    try:
        from faster_whisper import WhisperModel
    except ImportError as exc:
        from fastapi import HTTPException

        raise HTTPException(
            status_code=503,
            detail="Local transcription dependency is missing. Install backend requirements and restart the API.",
        ) from exc

    model_name = os.getenv("WHISPER_MODEL", "base")
    try:
        model = _load_model(model_name)
        segments, info = model.transcribe(str(path), beam_size=5, vad_filter=True)
        return " ".join(segment.text.strip() for segment in segments).strip(), info.language
    except Exception as exc:
        from fastapi import HTTPException

        raise HTTPException(
            status_code=503,
            detail="Local speech-to-text could not process this file. Check the audio format, model download and server logs.",
        ) from exc


def transcribe_audio_with_gemini(file_path: str) -> tuple[str, str | None]:
    """Transcribe uploaded audio with Gemini Transcribe 1, retaining spoken language."""
    from fastapi import HTTPException

    path = Path(file_path).resolve()
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Audio file not found on this server")

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise HTTPException(status_code=503, detail="Gemini transcription is selected but GEMINI_API_KEY is not configured in backend/.env")

    try:
        from google import genai
    except ImportError as exc:
        raise HTTPException(status_code=503, detail="Gemini SDK is missing. Install backend requirements and restart FastAPI.") from exc

    model_name = os.getenv("GEMINI_TRANSCRIPTION_MODEL", "gemini-transcribe-1").strip()
    client = None
    uploaded_file = None
    try:
        client = genai.Client(api_key=api_key, http_options={"api_version": "v1beta"})
        mime_type = _AUDIO_MIME_TYPES.get(path.suffix.lower(), "application/octet-stream")
        uploaded_file = client.files.upload(
            file=str(path),
            config={"mime_type": mime_type},
        )
        response = client.interactions.create(
            model=model_name,
            input=[
                {
                    "type": "audio",
                    "uri": uploaded_file.uri,
                    "mime_type": uploaded_file.mime_type,
                }
            ],
            generation_config={
                "transcription_config": {
                    "language_codes": [],
                    "mode": {"type": "verbatim", "timestamp_granularities": ["word"]},
                }
            },
        )
        steps = getattr(response, "steps", None) or []
        transcript = (getattr(response, "output_text", None) or "").strip()
        if not transcript:
            transcript = " ".join(
                text.strip()
                for step in steps
                for content in (getattr(step, "content", None) or [])
                if (text := getattr(content, "text", None))
            ).strip()
        language_codes: set[str] = set()
        for step in steps:
            for content in getattr(step, "content", None) or []:
                for annotation in getattr(content, "annotations", None) or []:
                    code = getattr(annotation, "language_code", None)
                    if getattr(annotation, "type", None) == "word_info" and code:
                        language_codes.add(code)
        language = next(iter(language_codes)) if len(language_codes) == 1 else None
        if not transcript:
            raise HTTPException(
                status_code=422,
                detail="Gemini returned an empty transcript. Check that the recording contains audible speech and that the correct microphone was selected, then record again.",
            )
        return transcript, language
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Gemini transcription request failed (%s)", type(exc).__name__)
        status_code = getattr(exc, "status_code", None)
        if status_code in {401, 403}:
            detail = "Google rejected GEMINI_API_KEY. Add a valid Gemini Developer API key from Google AI Studio, then restart FastAPI."
        elif status_code == 429:
            detail = "Gemini transcription quota or rate limit reached. Check the API project quota and try again later."
        else:
            detail = "Gemini could not transcribe this audio. Check model access, quota, network access and audio format, then try again."
        raise HTTPException(
            status_code=502,
            detail=detail,
        ) from exc
    finally:
        if client is not None and uploaded_file is not None and getattr(uploaded_file, "name", None):
            try:
                client.files.delete(name=uploaded_file.name)
            except Exception as cleanup_error:
                logger.warning("Could not remove temporary Gemini audio upload (%s)", type(cleanup_error).__name__)
