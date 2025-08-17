import React, { useState, useEffect } from 'react';
import {
  ApolloClient,
  InMemoryCache,
  ApolloProvider,
  useQuery,
  useMutation,
  useSubscription,
  gql
} from '@apollo/client';
import { WebSocketLink } from '@apollo/client/link/ws';
import { split, HttpLink } from '@apollo/client';
import { getMainDefinition } from '@apollo/client/utilities';

// --- Nhost and Firebase Configuration ---
// These are provided by the canvas environment. Do not change them.
const appId = typeof __app_id !== 'undefined' ? "default-app-id" : 'vekcpwmbkvdacpptwjbl';
const firebaseConfig = JSON.parse(typeof __firebase_config !== 'undefined' ? __firebase_config : '{}');
const initialAuthToken = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : '';
// --- End of Configuration ---

// Setup the Nhost/Hasura GraphQL client
const nhostConfig = {
  graphqlUrl: `https://${appId}.nhost.run/v1/graphql`,
  // The GraphQL client needs to be able to handle both HTTP (for queries/mutations) and
  // WebSockets (for subscriptions). We use `split` to route operations.
  splitLink: split(
    ({ query }) => {
      const definition = getMainDefinition(query);
      return (
        definition.kind === 'OperationDefinition' &&
        definition.operation === 'subscription'
      );
    },
    new WebSocketLink({
      uri: `wss://${appId}.nhost.run/v1/graphql`,
      options: {
        reconnect: true,
        connectionParams: () => {
          // This is where you'd send the authentication token.
          // For this example, we'll use a placeholder.
          return {
            headers: {
              Authorization: `Bearer ${initialAuthToken}`
            }
          };
        }
      }
    }),
    new HttpLink({
      uri: `https://${appId}.nhost.run/v1/graphql`,
      headers: {
        Authorization: `Bearer ${initialAuthToken}`
      }
    })
  )
};

const client = new ApolloClient({
  link: nhostConfig.splitLink,
  cache: new InMemoryCache(),
});

// GraphQL Queries, Mutations, and Subscriptions

// Subscription to get real-time chat messages for a specific chat ID
const GET_MESSAGES_SUBSCRIPTION = gql`
  subscription GetMessages($chatId: String!) {
    messages(where: {chat_id: {_eq: $chatId}}, order_by: {created_at: asc}) {
      id
      message_text
      role
      created_at
    }
  }
`;

// Mutation to create a new chat
const CREATE_CHAT_MUTATION = gql`
  mutation CreateChat {
    insert_chats_one(object: {}) {
      id
    }
  }
`;

// Mutation to insert a new message (used for the user's message)
const INSERT_MESSAGE_MUTATION = gql`
  mutation InsertMessage($chatId: String!, $messageText: String!, $role: String!) {
    insert_messages_one(object: {chat_id: $chatId, message_text: $messageText, role: $role}) {
      id
    }
  }
`;

// Mutation to call the Hasura Action
const SEND_MESSAGE_ACTION = gql`
  mutation SendMessage($chatId: String!, $messageText: String!) {
    sendMessage(input: {chat_id: $chatId, message_text: $messageText}) {
      message_text
    }
  }
`;

// Main App Component
const App = () => {
  const [currentChatId, setCurrentChatId] = useState(null);
  const [messageText, setMessageText] = useState('');

  // Get chat messages in real-time
  const { data: messagesData, loading: messagesLoading, error: messagesError } = useSubscription(
    GET_MESSAGES_SUBSCRIPTION,
    {
      variables: { chatId: currentChatId },
      skip: !currentChatId,
    }
  );

  // Mutations to interact with the backend
  const [createChat] = useMutation(CREATE_CHAT_MUTATION);
  const [insertMessage] = useMutation(INSERT_MESSAGE_MUTATION);
  const [sendMessageAction] = useMutation(SEND_MESSAGE_ACTION);

  // Handle creating a new chat
  const handleCreateChat = async () => {
    try {
      const { data } = await createChat();
      const newChatId = data.insert_chats_one.id;
      setCurrentChatId(newChatId);
    } catch (error) {
      console.error("Error creating chat:", error);
    }
  };

  // Handle sending a new message
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!messageText.trim() || !currentChatId) return;

    try {
      // Step 1: Insert the user's message into the database
      await insertMessage({
        variables: {
          chatId: currentChatId,
          messageText,
          role: 'user',
        },
      });

      // Step 2: Call the sendMessage Hasura Action to trigger the chatbot
      await sendMessageAction({
        variables: {
          chatId: currentChatId,
          messageText,
        },
      });

      setMessageText('');
    } catch (error) {
      console.error("Error sending message:", error);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col justify-center items-center font-inter p-4">
      <div className="bg-white rounded-xl shadow-lg w-full max-w-2xl flex flex-col h-[80vh]">
        {/* Chat Header */}
        <div className="p-4 border-b border-gray-200 flex justify-between items-center rounded-t-xl bg-gray-50">
          <h1 className="text-xl font-bold text-gray-800">Chatbot</h1>
          <button
            onClick={handleCreateChat}
            className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
          >
            New Chat
          </button>
        </div>

        {/* Message Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messagesLoading && <p className="text-gray-500 text-center">Loading messages...</p>}
          {messagesError && <p className="text-red-500 text-center">Error loading messages.</p>}
          {!currentChatId && (
            <p className="text-gray-500 text-center">
              Click 'New Chat' to start a conversation.
            </p>
          )}
          {messagesData?.messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-xs p-3 rounded-lg shadow-sm ${
                  msg.role === 'user'
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-200 text-gray-800'
                }`}
              >
                {msg.message_text}
              </div>
            </div>
          ))}
        </div>

        {/* Message Input */}
        <form onSubmit={handleSendMessage} className="p-4 border-t border-gray-200 rounded-b-xl bg-white">
          <div className="flex space-x-2">
            <input
              type="text"
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="flex-1 p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Type a message..."
              // disabled={!currentChatId}
            />
            <button
              type="submit"
              className={`px-6 py-3 rounded-lg text-white font-semibold transition-colors ${
                !currentChatId
                  ? 'bg-gray-400 cursor-not-allowed'
                  : 'bg-green-500 hover:bg-green-600'
              }`}
              // disabled={!currentChatId}
            >
              Send
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Apollo Provider wraps the App to provide the GraphQL client
export default () => (
  <ApolloProvider client={client}>
    <App />
  </ApolloProvider>
);