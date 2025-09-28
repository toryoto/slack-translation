import { config } from 'dotenv';
import { BotConfig, LanguageMapping, LanguageDisplay } from './types';

// 環境変数を読み込み
config();

export class Config {
  public static readonly bot: BotConfig = {
    slackBotToken: process.env.SLACK_BOT_TOKEN || '',
    slackSigningSecret: process.env.SLACK_SIGNING_SECRET || '',
    slackAppToken: process.env.SLACK_APP_TOKEN || '',
    openaiApiKey: process.env.OPENAI_API_KEY,
    openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    defaultTargetLanguage: process.env.DEFAULT_TARGET_LANGUAGE || 'en',
    enableDebugLogging: process.env.DEBUG_LOGGING === 'true'
  };

  public static readonly languages: LanguageMapping = {
    'english': 'en',
    'japanese': 'ja'
  };

  public static readonly languageNames: LanguageDisplay = {
    'en': '英訳',
    'ja': '日訳'
  };

  // 設定の妥当性をチェック
  public static validate(): void {
    const requiredEnvVars = [
      'SLACK_BOT_TOKEN',
      'SLACK_SIGNING_SECRET', 
      'SLACK_APP_TOKEN'
    ];

    const missingVars = requiredEnvVars.filter(
      varName => !process.env[varName]
    );

    if (missingVars.length > 0) {
      throw new Error(
        `必要な環境変数が設定されていません: ${missingVars.join(', ')}`
      );
    }

    if (!this.bot.slackBotToken.startsWith('xoxb-')) {
      throw new Error('SLACK_BOT_TOKEN の形式が正しくありません');
    }

    if (!this.bot.slackAppToken.startsWith('xapp-')) {
      throw new Error('SLACK_APP_TOKEN の形式が正しくありません');
    }
  }
}