import React, { useState } from 'react'
import { nhost } from './nhost'

export default function Auth({ onAuth }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState('signin')
  const [err, setErr] = useState(null)

  const submit = async e => {
    e.preventDefault()
    setErr(null)
    try {
      if (mode === 'signup') {
        const { session, error } = await nhost.auth.signUp({ email, password })
        if (error) throw error
        if (session) onAuth()
      } else {
        const { session, error } = await nhost.auth.signIn({ email, password })
        if (error) throw error
        if (session) onAuth()
      }
    } catch (e2) {
      setErr(e2.message)
    }
  }

  return (
    <div style={{maxWidth: 360, margin: '60px auto', fontFamily: 'sans-serif'}}>
      <h2>{mode === 'signup' ? 'Sign up' : 'Sign in'}</h2>
      <form onSubmit={submit}>
        <input value={email} onChange={e=>setEmail(e.target.value)} placeholder="email" type="email" required style={{width:'100%',padding:10,margin:'8px 0'}}/>
        <input value={password} onChange={e=>setPassword(e.target.value)} placeholder="password" type="password" required style={{width:'100%',padding:10,margin:'8px 0'}}/>
        <button type="submit" style={{padding:'10px 16px'}}>Submit</button>
      </form>
      {err && <p style={{color:'crimson'}}>{err}</p>}
      <p>
        {mode === 'signup' ? 'Have an account?' : 'New here?'}{' '}
        <button onClick={()=>setMode(mode==='signup'?'signin':'signup')} type="button">
          {mode === 'signup' ? 'Sign in' : 'Sign up'}
        </button>
      </p>
    </div>
  )
}