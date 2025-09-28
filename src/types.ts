// Slack関連の型定義
export interface SlackMessage {
  text: string;
  user: string;
  ts: string;
  channel: string;
  thread_ts?: string;
}

export interface ReactionEvent {
  type: 'reaction_added';
  user: string;
  reaction: string;
  item: {
    type: 'message';
    channel: string;
    ts: string;
  };
  item_user: string;
  event_ts: string;
}

// 翻訳関連の型定義
export interface TranslationRequest {
  text: string;
  targetLanguage: string;
  sourceLanguage?: string;
}

export interface TranslationResult {
  originalText: string;
  translatedText: string;
  sourceLanguage: string;
  targetLanguage: string;
}

// 言語マッピングの型定義
export interface LanguageMapping {
  [reactionName: string]: string;
}

export interface LanguageDisplay {
  [languageCode: string]: string;
}

// 設定の型定義
export interface BotConfig {
  slackBotToken: string;
  slackSigningSecret: string;
  slackAppToken: string;
  openaiApiKey?: string;
  openaiModel: string;
  defaultTargetLanguage: string;
  enableDebugLogging: boolean;
}

// エラー関連の型定義
export class TranslationError extends Error {
  constructor(
    message: string,
    public readonly originalText: string,
    public readonly targetLanguage: string
  ) {
    super(message);
    this.name = 'TranslationError';
  }
}

export class SlackAPIError extends Error {
  constructor(
    message: string,
    public readonly channel: string,
    public readonly timestamp?: string
  ) {
    super(message);
    this.name = 'SlackAPIError';
  }
}