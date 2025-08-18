import React, { useEffect, useState } from 'react'
import ReactDOM from 'react-dom/client'
import { ApolloProvider, useQuery, useMutation, useSubscription } from '@apollo/client'
import { nhost } from './nhost'
import { apolloClient } from './apollo'
import Auth from './Auth'
// App.jsx (top of file)
import {
  GET_CHATS,
  GET_MESSAGES_SUBSCRIPTION,
  CREATE_CHAT,
  INSERT_MESSAGE,
  SEND_MESSAGE_ACTION
} from './graphql';

function ChatUI() {
  const [currentChatId, setCurrentChatId] = useState(null)
  const [messageText, setMessageText] = useState('')

  const { data: chatsData, refetch: refetchChats } = useQuery(GET_CHATS)
  console.log("Mssg - ",SEND_MESSAGE_ACTION)
  const { data: msgsData } = useSubscription(GET_MESSAGES_SUBSCRIPTION, {
    variables: { chatId: currentChatId },
    // variables: { chatId: currentChatId, messages:  },
    skip: !currentChatId
  })

  const { data: messagesData, loading: messagesLoading, error: messagesError } =
  useSubscription(GET_MESSAGES_SUBSCRIPTION, {
    variables: { chatId: currentChatId },
    skip: !currentChatId,
  });

const [createChat] = useMutation(CREATE_CHAT);
const [insertMessage] = useMutation(INSERT_MESSAGE);
const [sendMessageAction] = useMutation(SEND_MESSAGE_ACTION);

  const startChat = async () => {
    const { data } = await createChat()
    setCurrentChatId(data.insert_chats_one.id)
  }

  const handleSendMessage = async (e) => {
    e.preventDefault();
    const text = messageText.trim();
    if (!text || !currentChatId) return;
  
    try {
      await insertMessage({
        variables: { chatId: currentChatId, messageText: text, role: 'user' },
      });
  
      const { data: actionData } = await sendMessageAction({
        variables: { chatId: currentChatId, messageText: text },
      });
  
      const assistantReply = actionData?.sendMessage?.message_text?.trim();
      if (assistantReply) {
        await insertMessage({
          variables: { chatId: currentChatId, messageText: assistantReply, role: 'assistant' },
        });
      }
  
      setMessageText('');
    } catch (err) {
      console.error('Error sending message:', err);
    }
  };
  return (
    <div style={{display:'grid', gridTemplateColumns:'260px 1fr', height:'100vh', fontFamily:'Inter, system-ui, sans-serif'}}>
      <aside style={{borderRight:'1px solid #eee', padding:16}}>
        <button onClick={startChat}>+ New Chat</button>
        <ul style={{listStyle:'none', padding:0}}>
          {chatsData?.chats.map(c => (
            <li key={c.id}>
              <button onClick={() => setCurrentChatId(c.id)}>
  {c.id.slice(0,8)} · {c.created_at ? new Date(c.created_at).toLocaleString() : '—'}
</button>
            </li>
          ))}
        </ul>
      </aside>
      <main style={{display:'flex', flexDirection:'column'}}>
        <div style={{flex:1, padding:16, overflow:'auto'}}>
          {!currentChatId && <p>Create or pick a chat</p>}
          {msgsData?.messages.map(m => (
            <div key={m.id} style={{display:'flex', justifyContent: m.role==='user'?'flex-end':'flex-start', margin:'8px 0'}}>
              <div style={{padding:'10px 14px', borderRadius:12, background:m.role==='user'?'#2563eb':'#eee', color:m.role==='user'?'#fff':'#111', maxWidth:520, whiteSpace:'pre-wrap'}}>
                {m.message_text}
              </div>
            </div>
          ))}
        </div>
        <form onSubmit={handleSendMessage} style={{display:'flex', gap:8, padding:16, borderTop:'1px solid #eee'}}>
          <input value={messageText} onChange={e=>setMessageText(e.target.value)} placeholder="Type a message…" disabled={!currentChatId} style={{flex:1, padding:12}}/>
          <button disabled={!currentChatId}>Send</button>
        </form>
      </main>
    </div>
  )
}

function Root() {
  const [ready, setReady] = useState(false)
  const isAuth = nhost.auth.isAuthenticated()

  useEffect(() => {
    const sub = nhost.auth.onAuthStateChanged(() => setReady(v => !v))
    return () => sub.data?.unsubscribe?.()
  }, [])

  if (!isAuth) return <Auth onAuth={() => setReady(v => !v)} />
  return <ChatUI />
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <ApolloProvider client={apolloClient}>
    <Root />
  </ApolloProvider>
)