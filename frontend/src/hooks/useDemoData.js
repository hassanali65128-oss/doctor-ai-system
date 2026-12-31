import { useContext } from 'react'
import { DemoDataContext } from '../context/DemoDataContext'

export function useDemoData() {
  const ctx = useContext(DemoDataContext)
  if (!ctx) {
    throw new Error('useDemoData must be used inside DemoDataProvider')
  }
  return ctx
}
