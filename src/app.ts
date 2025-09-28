import { App, ExpressReceiver } from '@slack/bolt';
import { TranslationService } from './translationService';
import { Config } from './config';
import { TranslationError } from './types';
import { Request, Response } from 'express';

Config.validate();

const receiver = new ExpressReceiver({
    signingSecret: Config.bot.slackSigningSecret,
    processBeforeResponse: true // Cloud Functionsで重要
  });

// const app = new App({
//   token: Config.bot.slackBotToken,
//   signingSecret: Config.bot.slackSigningSecret,
//   socketMode: true,
//   appToken: Config.bot.slackAppToken
// });

const app = new App({
    token: Config.bot.slackBotToken,
    receiver
});

const translationService = new TranslationService();

app.event('reaction_added', async ({ event, client }) => {
  try {
    // :english: または :japanese: スタンプのみ処理
    const targetLanguage = Config.languages[event.reaction];
    if (!targetLanguage) {
      return; // 対象外のスタンプは無視
    }

    if (Config.bot.enableDebugLogging) {
      console.log(`翻訳スタンプ検出: :${event.reaction}: -> ${targetLanguage}`);
    }

    const result = await client.conversations.history({
      channel: event.item.channel,
      latest: event.item.ts,
      limit: 1,
      inclusive: true
    });

    const originalText = result.messages?.[0]?.text;
    if (!originalText) {
      if (Config.bot.enableDebugLogging) {
        console.log('翻訳対象のテキストがありません');
      }
      return;
    }

    const translationResult = await translationService.translateText({
      text: originalText,
      targetLanguage: targetLanguage
    });

    await client.chat.postEphemeral({
        channel: event.item.channel,
        user: event.user,
        text: `\`\`\`\n${translationResult.translatedText}\n\`\`\``,
      });

    if (Config.bot.enableDebugLogging) {
      console.log(`翻訳完了: ${translationResult.sourceLanguage} -> ${targetLanguage}`);
      console.log(`原文: ${originalText}`);
      console.log(`翻訳: ${translationResult.translatedText}`);
    }

  } catch (error) {
    if (error instanceof TranslationError) {
      console.error('翻訳エラー:', error.message);
      
      await client.chat.postMessage({
        channel: event.item.channel,
        thread_ts: event.item.ts,
        text: `❌ 翻訳エラー: ${error.message}`
      });
    } else {
      console.error('予期しないエラー:', error);
      
      await client.chat.postMessage({
        channel: event.item.channel,
        thread_ts: event.item.ts,
        text: '❌ 翻訳中にエラーが発生しました'
      });
    }
  }
});

// // ローカルでの検証用
// (async () => {
//   try {
//     await app.start();
//     console.log('Slack翻訳Bot起動');
//     console.log(`📊 デバッグログ: ${Config.bot.enableDebugLogging ? '有効' : '無効'}`);
//   } catch (error) {
//     console.error('❌ Bot起動エラー:', error);
//     process.exit(1);
//   }
// })();


export const slackTranslationBot = (req: Request, res: Response) => {
    return receiver.app(req, res);
};  