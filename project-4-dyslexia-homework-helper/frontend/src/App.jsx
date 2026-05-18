import { useState, useRef, useEffect, useCallback } from 'react'

// ── OpenDyslexic font (loaded from CDN) ─────────────────────
const DYSLEXIC_FONT_URL =
  'https://cdn.jsdelivr.net/npm/open-dyslexic@1.0.3/open-dyslexic-regular.otf'

const FONT_FACE_RULE = `
@font-face {
  font-family: 'OpenDyslexic';
  src: url('${DYSLEXIC_FONT_URL}') format('opentype');
  font-weight: normal;
  font-style: normal;
}
`

export default function App() {
  // ── State ─────────────────────────────────────────────────
  const [sessionId, setSessionId] = useState('')
  const [imagePreview, setImagePreview] = useState(null)
  const [ocrText, setOcrText] = useState('')
  const [explanation, setExplanation] = useState('')
  const [sentences, setSentences] = useState([])
  const [activeSentence, setActiveSentence] = useState(-1)
  const [conversation, setConversation] = useState([])
  const [partialTranscript, setPartialTranscript] = useState('')

  // Controls
  const [mode, setMode] = useState('read')
  const [readingLevel, setReadingLevel] = useState('medium')
  const [fontSize, setFontSize] = useState(22)
  const [useDyslexicFont, setUseDyslexicFont] = useState(true)
  const [voiceId, setVoiceId] = useState('')
  const [voices, setVoices] = useState([])
  const [refAudioFile, setRefAudioFile] = useState(null)
  const [refAudioName, setRefAudioName] = useState('')

  // UI state
  const [appState, setAppState] = useState('idle') // idle, uploading, processing, listening, thinking, speaking
  const [showSettings, setShowSettings] = useState(false)
  const [error, setError] = useState('')

  // Refs
  const sessionIdRef = useRef('')
  const wsRef = useRef(null)
  const audioCtxRef = useRef(null)
  const micStreamRef = useRef(null)
  const scriptNodeRef = useRef(null)
  const audioRef = useRef(null)
  const fileInputRef = useRef(null)

  // Keep sessionIdRef in sync
  useEffect(() => { sessionIdRef.current = sessionId }, [sessionId])

  // ── Load font face ────────────────────────────────────────
  useEffect(() => {
    const style = document.createElement('style')
    style.textContent = FONT_FACE_RULE
    document.head.appendChild(style)
    return () => document.head.removeChild(style)
  }, [])

  // ── Load voices on mount ──────────────────────────────────
  useEffect(() => {
    fetch('/api/voices')
      .then((r) => r.json())
      .then((data) => {
        setVoices(data.voices || [])
        const warm = data.voices?.find((v) => /Marie.*Curious|Oliver.*Cheerful|Jane.*Confident/i.test(v.name))
        if (warm) setVoiceId(warm.id)
        else if (data.voices?.length) setVoiceId(data.voices[0].id)
      })
      .catch(() => {})
  }, [])

  // ── WebSocket for STT ─────────────────────────────────────
  const connectWs = useCallback(() => {
    if (wsRef.current && wsRef.current.readyState <= 1) return wsRef.current
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws'
    const ws = new WebSocket(`${proto}://${window.location.host}/ws`)
    ws.binaryType = 'arraybuffer'

    ws.onmessage = (evt) => {
      const msg = JSON.parse(evt.data)
      if (msg.type === 'partial') {
        setPartialTranscript((prev) => prev + msg.text)
      } else if (msg.type === 'transcript') {
        setPartialTranscript('')
        if (msg.text) {
          handleFollowUp(msg.text)
        } else {
          setAppState('idle')
        }
      } else if (msg.type === 'error') {
        setError(msg.message)
        setAppState('idle')
      }
    }

    ws.onclose = () => { wsRef.current = null }
    wsRef.current = ws
    return ws
  }, [])

  // ── Image upload / camera ─────────────────────────────────
  const handleImageSelect = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setError('')

    // Preview
    const reader = new FileReader()
    reader.onload = (ev) => setImagePreview(ev.target.result)
    reader.readAsDataURL(file)

    // Upload and process
    setAppState('processing')
    const formData = new FormData()
    formData.append('file', file)
    formData.append('mode', mode)
    formData.append('reading_level', readingLevel)
    if (sessionId) formData.append('session_id', sessionId)

    try {
      const resp = await fetch('/api/process-image', { method: 'POST', body: formData })
      const data = await resp.json()

      if (data.error) {
        setError(data.error)
        setAppState('idle')
        return
      }

      setSessionId(data.session_id)
      setOcrText(data.ocr_text)
      setExplanation(data.explanation)
      setSentences(data.sentences || [])
      setConversation([{ role: 'assistant', text: data.explanation }])
      setAppState('idle')

      // Auto-play TTS
      speakText(data.explanation)
    } catch (err) {
      setError(`Upload failed: ${err.message}`)
      setAppState('idle')
    }
  }

  // ── Re-explain with different mode ────────────────────────
  const reExplain = async (newMode) => {
    if (!imagePreview) return
    // Stop any playing audio before switching modes
    stoppedRef.current = true
    if (audioRef.current) {
      audioRef.current.onended = null
      audioRef.current.pause()
    }
    setActiveSentence(-1)
    setMode(newMode)
    setError('')
    setAppState('processing')

    // Re-upload the image blob
    const resp = await fetch(imagePreview)
    const blob = await resp.blob()
    const file = new File([blob], 'homework.jpg', { type: blob.type })

    const formData = new FormData()
    formData.append('file', file)
    formData.append('mode', newMode)
    formData.append('reading_level', readingLevel)
    if (sessionId) formData.append('session_id', sessionId)

    try {
      const result = await fetch('/api/process-image', { method: 'POST', body: formData })
      const data = await result.json()
      setSessionId(data.session_id)
      setOcrText(data.ocr_text)
      setExplanation(data.explanation)
      setSentences(data.sentences || [])
      setConversation([{ role: 'assistant', text: data.explanation }])
      setAppState('idle')
      speakText(data.explanation)
    } catch (err) {
      setError(`Failed: ${err.message}`)
      setAppState('idle')
    }
  }

  // ── Follow-up (voice or after STT) ────────────────────────
  const handleFollowUp = async (question) => {
    const sid = sessionIdRef.current
    if (!sid) {
      setError('Please upload a homework photo first.')
      setAppState('idle')
      return
    }

    setConversation((prev) => [...prev, { role: 'user', text: question }])
    setAppState('thinking')

    const formData = new FormData()
    formData.append('question', question)
    formData.append('session_id', sid)
    formData.append('reading_level', readingLevel)

    try {
      const resp = await fetch('/api/followup', { method: 'POST', body: formData })
      const data = await resp.json()

      if (data.error) {
        setError(data.error)
        setAppState('idle')
        return
      }

      setExplanation(data.answer)
      setSentences(data.sentences || [])
      setConversation((prev) => [...prev, { role: 'assistant', text: data.answer }])
      setAppState('idle')
      speakText(data.answer)
    } catch (err) {
      setError(`Follow-up failed: ${err.message}`)
      setAppState('idle')
    }
  }

  // ── TTS: one sentence at a time for accurate highlighting ──
  const stoppedRef = useRef(false)

  const speakText = async (text) => {
    if (!text) return
    stoppedRef.current = false
    setAppState('speaking')

    const sentenceList = splitSentences(text)
    if (sentenceList.length === 0) { setAppState('idle'); return }

    const fetchTTS = async (sentence) => {
      const formData = new FormData()
      formData.append('text', sentence)
      if (refAudioFile) {
        formData.append('ref_audio', refAudioFile)
      } else if (voiceId) {
        formData.append('voice_id', voiceId)
      }
      const resp = await fetch('/api/tts', { method: 'POST', body: formData })
      const data = await resp.json()
      if (!data.audio_data) return null
      const bytes = Uint8Array.from(atob(data.audio_data), (c) => c.charCodeAt(0))
      return new Blob([bytes], { type: 'audio/mpeg' })
    }

    // Fetch in batches of 3 to avoid rate limits, then play as ready
    const fetchBatch = async (sentences, startIdx) => {
      const results = await Promise.all(sentences.map(fetchTTS))
      return results.map((blob, i) => ({ blob, idx: startIdx + i }))
    }

    try {
      // Pre-fetch first batch while we start playing
      const BATCH = 3
      let blobMap = new Map()
      let fetchIdx = 0

      const fetchNextBatch = async () => {
        if (fetchIdx >= sentenceList.length) return
        const batch = sentenceList.slice(fetchIdx, fetchIdx + BATCH)
        const startAt = fetchIdx
        fetchIdx += BATCH
        const results = await fetchBatch(batch, startAt)
        for (const r of results) blobMap.set(r.idx, r.blob)
      }

      // Kick off first batch
      await fetchNextBatch()

      for (let i = 0; i < sentenceList.length; i++) {
        if (stoppedRef.current) break

        // Start fetching next batch while current sentence plays
        if (i + BATCH <= sentenceList.length && !blobMap.has(i + BATCH)) {
          fetchNextBatch() // intentionally not awaited — runs in background
        }

        // Wait for this sentence's audio if not yet fetched
        while (!blobMap.has(i) && !stoppedRef.current) {
          await new Promise((r) => setTimeout(r, 100))
        }
        if (stoppedRef.current) break

        const blob = blobMap.get(i)
        if (!blob) continue

        setActiveSentence(i)
        const url = URL.createObjectURL(blob)
        const audio = new Audio(url)
        audioRef.current = audio

        await new Promise((resolve) => {
          const done = () => { URL.revokeObjectURL(url); resolve() }
          audio.onended = done
          audio.onerror = done
          audio.onpause = done
          audio.play().catch(resolve)
        })
      }
    } catch (err) {
      setError(`TTS failed: ${err.message}`)
    }

    if (!stoppedRef.current) {
      setAppState('idle')
      setActiveSentence(-1)
    }
  }

  const stopSpeaking = () => {
    stoppedRef.current = true
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
    }
    setAppState('idle')
    setActiveSentence(-1)
  }

  const replaySpeaking = () => {
    if (explanation) speakText(explanation)
  }

  // ── Voice input (STT) ─────────────────────────────────────
  const startListening = async () => {
    setError('')
    const ws = connectWs()

    // Wait for WS to open
    if (ws.readyState === 0) {
      await new Promise((resolve) => {
        ws.addEventListener('open', resolve, { once: true })
      })
    }

    // Get mic
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { sampleRate: 16000, channelCount: 1, echoCancellation: true },
      })
      micStreamRef.current = stream

      const audioCtx = new (window.AudioContext || window.webkitAudioContext)({
        sampleRate: 16000,
      })
      audioCtxRef.current = audioCtx

      const source = audioCtx.createMediaStreamSource(stream)
      const scriptNode = audioCtx.createScriptProcessor(4096, 1, 1)
      scriptNodeRef.current = scriptNode

      scriptNode.onaudioprocess = (e) => {
        if (ws.readyState !== 1) return
        const float32 = e.inputBuffer.getChannelData(0)
        const int16 = new Int16Array(float32.length)
        for (let i = 0; i < float32.length; i++) {
          int16[i] = Math.max(-32768, Math.min(32767, Math.round(float32[i] * 32767)))
        }
        ws.send(int16.buffer)
      }

      // Tell server to start listening BEFORE connecting audio source
      // to avoid sending binary frames before the text command
      ws.send(JSON.stringify({ type: 'start_listening' }))
      setAppState('listening')

      source.connect(scriptNode)
      scriptNode.connect(audioCtx.destination)
    } catch (err) {
      setError(`Microphone error: ${err.message}`)
    }
  }

  const stopListening = () => {
    if (scriptNodeRef.current) {
      scriptNodeRef.current.disconnect()
      scriptNodeRef.current = null
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop())
      micStreamRef.current = null
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close()
      audioCtxRef.current = null
    }
    if (wsRef.current && wsRef.current.readyState === 1) {
      wsRef.current.send(JSON.stringify({ type: 'stop_listening' }))
    }
  }

  const toggleListening = () => {
    if (appState === 'listening') {
      stopListening()
    } else {
      if (appState === 'speaking') stopSpeaking()
      startListening()
    }
  }

  // ── Reset session ─────────────────────────────────────────
  const resetSession = async () => {
    stopSpeaking()
    if (sessionId) {
      const formData = new FormData()
      formData.append('session_id', sessionId)
      await fetch('/api/reset', { method: 'POST', body: formData }).catch(() => {})
    }
    setSessionId('')
    setImagePreview(null)
    setOcrText('')
    setExplanation('')
    setSentences([])
    setConversation([])
    setError('')
    setAppState('idle')
    setActiveSentence(-1)
  }

  // ── Ref audio upload ──────────────────────────────────────
  const handleRefAudio = (e) => {
    const file = e.target.files?.[0]
    if (file) {
      setRefAudioFile(file)
      setRefAudioName(file.name)
    }
  }

  const clearRefAudio = () => {
    setRefAudioFile(null)
    setRefAudioName('')
  }

  // ── Helper ────────────────────────────────────────────────
  function splitSentences(text) {
    return text.split(/(?<=[.!?])\s+/).filter(Boolean)
  }

  // ── Styles ────────────────────────────────────────────────
  const fontFamily = useDyslexicFont
    ? "'OpenDyslexic', 'Comic Sans MS', sans-serif"
    : "'Segoe UI', system-ui, sans-serif"

  const S = {
    page: {
      minHeight: '100vh',
      background: '#1a1a2e',
      color: '#e8e8e8',
      fontFamily,
      fontSize: `${fontSize}px`,
      lineHeight: 1.8,
      padding: 0,
      margin: 0,
    },
    header: {
      background: '#16213e',
      padding: '16px 24px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderBottom: '2px solid #0f3460',
    },
    title: {
      fontSize: '24px',
      fontWeight: 'bold',
      color: '#e94560',
      margin: 0,
    },
    headerRight: {
      display: 'flex',
      gap: '12px',
      alignItems: 'center',
    },
    main: {
      maxWidth: '900px',
      margin: '0 auto',
      padding: '24px',
    },
    badge: {
      display: 'inline-block',
      padding: '4px 14px',
      borderRadius: '20px',
      fontSize: '14px',
      fontWeight: 'bold',
      textTransform: 'uppercase',
      letterSpacing: '0.5px',
    },
    uploadArea: {
      border: '3px dashed #0f3460',
      borderRadius: '16px',
      padding: '40px',
      textAlign: 'center',
      cursor: 'pointer',
      background: '#16213e',
      marginBottom: '24px',
      transition: 'border-color 0.2s',
    },
    uploadIcon: {
      fontSize: '48px',
      marginBottom: '12px',
    },
    uploadText: {
      fontSize: '18px',
      color: '#a0a0c0',
    },
    bigBtn: {
      padding: '16px 32px',
      borderRadius: '12px',
      border: 'none',
      fontSize: '18px',
      fontWeight: 'bold',
      cursor: 'pointer',
      fontFamily,
      transition: 'transform 0.1s, background 0.2s',
      display: 'inline-flex',
      alignItems: 'center',
      gap: '8px',
    },
    modeBar: {
      display: 'flex',
      gap: '8px',
      marginBottom: '20px',
      flexWrap: 'wrap',
    },
    modeBtn: (active) => ({
      padding: '10px 20px',
      borderRadius: '10px',
      border: active ? '2px solid #e94560' : '2px solid #0f3460',
      background: active ? '#e94560' : '#16213e',
      color: active ? '#fff' : '#a0a0c0',
      fontSize: '16px',
      fontWeight: 'bold',
      cursor: 'pointer',
      fontFamily,
    }),
    previewContainer: {
      marginBottom: '20px',
      borderRadius: '12px',
      overflow: 'hidden',
      border: '2px solid #0f3460',
      background: '#16213e',
    },
    previewImg: {
      width: '100%',
      maxHeight: '300px',
      objectFit: 'contain',
      background: '#0a0a1a',
    },
    explanationPanel: {
      background: '#16213e',
      borderRadius: '16px',
      padding: '24px',
      marginBottom: '20px',
      border: '2px solid #0f3460',
    },
    sentence: (isActive) => ({
      display: 'inline',
      background: isActive ? '#e9456040' : 'transparent',
      borderRadius: isActive ? '4px' : '0',
      padding: isActive ? '2px 4px' : '0',
      transition: 'background 0.3s',
    }),
    convBubble: (role) => ({
      background: role === 'user' ? '#0f3460' : '#1a1a3e',
      borderRadius: '12px',
      padding: '12px 16px',
      marginBottom: '8px',
      borderLeft: role === 'user' ? '4px solid #e94560' : '4px solid #533483',
    }),
    convRole: {
      fontSize: '12px',
      color: '#888',
      marginBottom: '4px',
      textTransform: 'uppercase',
    },
    talkBtn: (isListening) => ({
      padding: '20px 40px',
      borderRadius: '50px',
      border: 'none',
      fontSize: '22px',
      fontWeight: 'bold',
      cursor: 'pointer',
      fontFamily,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '12px',
      width: '100%',
      maxWidth: '400px',
      margin: '20px auto',
      transition: 'transform 0.1s, background 0.2s',
      background: isListening ? '#e94560' : '#533483',
      color: '#fff',
      animation: isListening ? 'pulse 1.5s infinite' : 'none',
    }),
    audioControls: {
      display: 'flex',
      gap: '10px',
      justifyContent: 'center',
      marginBottom: '16px',
    },
    smallBtn: {
      padding: '8px 18px',
      borderRadius: '8px',
      border: '2px solid #0f3460',
      background: '#16213e',
      color: '#e8e8e8',
      fontSize: '14px',
      cursor: 'pointer',
      fontFamily,
    },
    settingsOverlay: {
      position: 'fixed',
      top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(0,0,0,0.7)',
      zIndex: 100,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    },
    settingsBox: {
      background: '#16213e',
      borderRadius: '16px',
      padding: '28px',
      width: '90%',
      maxWidth: '500px',
      maxHeight: '80vh',
      overflowY: 'auto',
      border: '2px solid #0f3460',
    },
    settingsRow: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: '16px',
      gap: '12px',
      flexWrap: 'wrap',
    },
    label: {
      fontSize: '16px',
      color: '#a0a0c0',
      minWidth: '120px',
    },
    select: {
      padding: '8px 12px',
      borderRadius: '8px',
      border: '1px solid #0f3460',
      background: '#1a1a2e',
      color: '#e8e8e8',
      fontSize: '15px',
      fontFamily,
      flex: 1,
      minWidth: '150px',
    },
    error: {
      background: '#e9456030',
      border: '1px solid #e94560',
      borderRadius: '8px',
      padding: '10px 14px',
      marginBottom: '16px',
      color: '#e94560',
      fontSize: '14px',
    },
    partial: {
      color: '#888',
      fontStyle: 'italic',
      textAlign: 'center',
      marginBottom: '12px',
      minHeight: '24px',
    },
  }

  const badgeColors = {
    idle: { background: '#333', color: '#888' },
    uploading: { background: '#0f3460', color: '#6ec6ff' },
    processing: { background: '#533483', color: '#d4a5ff' },
    listening: { background: '#e94560', color: '#fff' },
    thinking: { background: '#533483', color: '#d4a5ff' },
    speaking: { background: '#0f3460', color: '#6ec6ff' },
  }

  const stateLabels = {
    idle: 'Ready',
    uploading: 'Uploading...',
    processing: 'Reading your homework...',
    listening: 'Listening...',
    thinking: 'Thinking...',
    speaking: 'Speaking...',
  }

  // ── Render ────────────────────────────────────────────────
  return (
    <div style={S.page}>
      <style>{`
        @keyframes pulse {
          0% { box-shadow: 0 0 0 0 rgba(233,69,96,0.5); }
          70% { box-shadow: 0 0 0 20px rgba(233,69,96,0); }
          100% { box-shadow: 0 0 0 0 rgba(233,69,96,0); }
        }
      `}</style>

      {/* Header */}
      <header style={S.header}>
        <h1 style={S.title}>Homework Helper</h1>
        <div style={S.headerRight}>
          <span style={{ ...S.badge, ...badgeColors[appState] }}>
            {stateLabels[appState]}
          </span>
          <button
            style={{ ...S.smallBtn, fontSize: '16px' }}
            onClick={() => setShowSettings(true)}
          >
            Settings
          </button>
          {sessionId && (
            <button style={S.smallBtn} onClick={resetSession}>
              New Page
            </button>
          )}
        </div>
      </header>

      <main style={S.main}>
        {error && (
          <div style={S.error}>
            {error}
            <button
              style={{ ...S.smallBtn, marginLeft: '10px', padding: '2px 10px' }}
              onClick={() => setError('')}
            >
              dismiss
            </button>
          </div>
        )}

        {/* Upload area */}
        {!imagePreview && (
          <div
            style={S.uploadArea}
            onClick={() => fileInputRef.current?.click()}
          >
            <div style={S.uploadIcon}>📷</div>
            <div style={S.uploadText}>
              Tap to take a photo or upload your homework
            </div>
            <div style={{ ...S.uploadText, fontSize: '14px', marginTop: '8px' }}>
              Supports photos, screenshots, and scanned pages
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              style={{ display: 'none' }}
              onChange={handleImageSelect}
            />
          </div>
        )}

        {/* Image preview + controls */}
        {imagePreview && (
          <>
            <div style={S.previewContainer}>
              <img src={imagePreview} alt="Homework" style={S.previewImg} />
            </div>

            {/* Mode bar */}
            <div style={S.modeBar}>
              <button
                style={S.modeBtn(mode === 'read')}
                onClick={() => reExplain('read')}
                disabled={appState === 'processing'}
              >
                Read It To Me
              </button>
              <button
                style={S.modeBtn(mode === 'explain')}
                onClick={() => reExplain('explain')}
                disabled={appState === 'processing'}
              >
                Explain It
              </button>
              <button
                style={S.modeBtn(mode === 'walkthrough')}
                onClick={() => reExplain('walkthrough')}
                disabled={appState === 'processing'}
              >
                Walk Me Through It
              </button>
              <button
                style={{ ...S.smallBtn, marginLeft: 'auto' }}
                onClick={() => {
                  setImagePreview(null)
                  fileInputRef.current?.click()
                }}
              >
                New Photo
              </button>
            </div>

            {/* Audio controls */}
            {explanation && (
              <div style={S.audioControls}>
                {appState === 'speaking' ? (
                  <button style={{ ...S.bigBtn, background: '#e94560', color: '#fff' }} onClick={stopSpeaking}>
                    Stop
                  </button>
                ) : (
                  <button style={{ ...S.bigBtn, background: '#533483', color: '#fff' }} onClick={replaySpeaking}>
                    Replay
                  </button>
                )}
              </div>
            )}

            {/* Explanation display with sentence highlighting */}
            {explanation && (
              <div style={S.explanationPanel}>
                {splitSentences(explanation).map((s, i) => (
                  <span key={i} style={S.sentence(i === activeSentence)}>
                    {s}{' '}
                  </span>
                ))}
              </div>
            )}

            {/* Conversation history */}
            {conversation.length > 1 && (
              <div style={{ marginBottom: '20px' }}>
                <div style={{ fontSize: '14px', color: '#888', marginBottom: '8px' }}>
                  Conversation
                </div>
                {conversation.map((msg, i) => (
                  <div key={i} style={S.convBubble(msg.role)}>
                    <div style={S.convRole}>
                      {msg.role === 'user' ? 'You asked' : 'Helper'}
                    </div>
                    <div>{msg.text}</div>
                  </div>
                ))}
              </div>
            )}

            {/* Partial transcript */}
            {partialTranscript && (
              <div style={S.partial}>{partialTranscript}</div>
            )}

            {/* Processing indicator */}
            {(appState === 'processing' || appState === 'thinking') && (
              <div style={{ textAlign: 'center', padding: '20px', color: '#a0a0c0' }}>
                {appState === 'processing' ? 'Reading your homework...' : 'Thinking...'}
              </div>
            )}

            {/* Talk button */}
            <button
              style={S.talkBtn(appState === 'listening')}
              onClick={toggleListening}
              disabled={appState === 'processing' || appState === 'thinking'}
            >
              {appState === 'listening' ? 'Tap to stop' : 'Ask a question'}
            </button>
          </>
        )}
      </main>

      {/* Settings overlay */}
      {showSettings && (
        <div style={S.settingsOverlay} onClick={() => setShowSettings(false)}>
          <div style={S.settingsBox} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ color: '#e94560', marginTop: 0 }}>Settings</h2>

            <div style={S.settingsRow}>
              <span style={S.label}>Reading Level</span>
              <select
                style={S.select}
                value={readingLevel}
                onChange={(e) => setReadingLevel(e.target.value)}
              >
                <option value="simple">Simple (ages 7-8)</option>
                <option value="medium">Medium (ages 9-10)</option>
                <option value="detailed">Detailed (ages 11-12)</option>
              </select>
            </div>

            <div style={S.settingsRow}>
              <span style={S.label}>Font Size</span>
              <input
                type="range"
                min="16"
                max="36"
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value))}
                style={{ flex: 1 }}
              />
              <span style={{ color: '#e8e8e8', minWidth: '30px' }}>{fontSize}</span>
            </div>

            <div style={S.settingsRow}>
              <span style={S.label}>Dyslexia Font</span>
              <button
                style={{
                  ...S.smallBtn,
                  background: useDyslexicFont ? '#e94560' : '#16213e',
                  color: useDyslexicFont ? '#fff' : '#a0a0c0',
                }}
                onClick={() => setUseDyslexicFont(!useDyslexicFont)}
              >
                {useDyslexicFont ? 'ON' : 'OFF'}
              </button>
            </div>

            <div style={S.settingsRow}>
              <span style={S.label}>Voice</span>
              <select
                style={S.select}
                value={voiceId}
                onChange={(e) => setVoiceId(e.target.value)}
              >
                {voices.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </div>

            <div style={S.settingsRow}>
              <span style={S.label}>Clone Voice</span>
              <div style={{ flex: 1 }}>
                {refAudioName ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ color: '#6ec6ff', fontSize: '14px' }}>{refAudioName}</span>
                    <button style={S.smallBtn} onClick={clearRefAudio}>Remove</button>
                  </div>
                ) : (
                  <>
                    <button
                      style={S.smallBtn}
                      onClick={() => document.getElementById('ref-audio-input')?.click()}
                    >
                      Upload audio clip
                    </button>
                    <input
                      id="ref-audio-input"
                      type="file"
                      accept="audio/*"
                      style={{ display: 'none' }}
                      onChange={handleRefAudio}
                    />
                    <div style={{ fontSize: '12px', color: '#888', marginTop: '4px' }}>
                      Short clip of a familiar voice (parent, teacher)
                    </div>
                  </>
                )}
              </div>
            </div>

            <button
              style={{ ...S.bigBtn, background: '#e94560', color: '#fff', width: '100%', justifyContent: 'center', marginTop: '12px' }}
              onClick={() => setShowSettings(false)}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
