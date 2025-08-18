// src/graphql.js
import { gql } from '@apollo/client';

export const GET_CHATS = gql`
  query MyChats {
    chats(order_by: { created_at: desc }) {
      id
      created_at
    }
  }
`;

export const GET_MESSAGES_SUBSCRIPTION = gql`
  subscription GetMessages($chatId: uuid!) {
    messages(
      where: { chat_id: { _eq: $chatId } }
      order_by: { created_at: asc }
    ) {
      id
      role
      message_text
      created_at
    }
  }
`;

export const CREATE_CHAT = gql`
  mutation CreateChat {
    insert_chats_one(object: {}) { id }
  }
`;

export const INSERT_MESSAGE = gql`
  mutation InsertMessage($chatId: uuid!, $messageText: String!, $role: String!) {
    insert_messages_one(
      object: { chat_id: $chatId, message_text: $messageText, role: $role }
    ) { id }
  }
`;

export const SEND_MESSAGE_ACTION = gql`
  mutation SendMessage($chatId: uuid!, $messageText: String!) {
    sendMessage(input: { chat_id: $chatId, message_text: $messageText }) {
      message_text
    }
  }
`;
console.log("gql -", SEND_MESSAGE_ACTION)