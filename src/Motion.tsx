import {useText} from './language'
import {createContext, useContext, useState, type ReactNode} from 'react'

const Motion = createContext({paused: false, toggle: () => {}})

export function MotionProvider({children}: {children: ReactNode}) {
  const [paused, setPaused] = useState(false)
  return <Motion.Provider value={{paused, toggle: () => setPaused(value => !value)}}>
    {children}
  </Motion.Provider>
}

export function useMotionPaused() {
  return useContext(Motion).paused
}

export function MotionControl() {
  const tr=useText()
  const {paused, toggle} = useContext(Motion)
  const label = paused ? tr('Putar animasi','Play animation') : tr('Jeda animasi','Pause animation')
  return <button className="motion-control" aria-label={label} title={label} onClick={toggle}>
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d={paused ? 'M4 2L14 8L4 14Z' : 'M4 2H7V14H4ZM9 2H12V14H9Z'}/>
    </svg>
  </button>
}
