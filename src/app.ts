import { App, ExpressReceiver } from '@slack/bolt';
import { TranslationService } from './translationService';
import { Config } from './config';
import { TranslationError } from './types';
import { Request, Response } from 'express';

Config.validate();

const receiver = new ExpressReceiver({
    signingSecret: Config.bot.slackSigningSecret,
    processBeforeResponse: false,
    endpoints: { events: '/' },
});

const app = new App({
    token: Config.bot.slackBotToken,
    receiver,
    processBeforeResponse: false
});

const translationService = new TranslationService();

// URL検証への対応
receiver.router.post('/', (req: Request, res: Response, next) => {
    console.log('リクエスト受信:', {
        method: req.method,
        path: req.path,
        body: req.body
    });
    
    if (req.body && req.body.type === 'url_verification' && req.body.challenge) {
        console.log('URL検証リクエスト - challenge返却:', req.body.challenge);
        return res.status(200).send(req.body.challenge);
    }
    
    return next();
});

// リアクション追加イベントのハンドリング
app.event('reaction_added', async ({ event, client }) => {
    try {
        console.log('reaction_added イベント受信:', event);
        
        const targetLanguage = Config.languages[event.reaction];
        if (!targetLanguage) {
            console.log(`対象外のスタンプ: ${event.reaction}`);
            return;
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
            console.log('翻訳対象のテキストがありません');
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

        console.log(`翻訳完了: ${translationResult.sourceLanguage} -> ${targetLanguage}`);

    } catch (error) {
        console.error('エラー発生:', error);
        
        if (error instanceof TranslationError) {
            await client.chat.postMessage({
                channel: event.item.channel,
                thread_ts: event.item.ts,
                text: `❌ 翻訳エラー: ${error.message}`
            });
        } else {
            await client.chat.postMessage({
                channel: event.item.channel,
                thread_ts: event.item.ts,
                text: '❌ 翻訳中にエラーが発生しました'
            });
        }
    }
});

export const slackTranslationBot = (req: Request, res: Response): void => {
    console.log('slackTranslationBot関数が呼び出されました');
    console.log('Request method:', req.method);
    console.log('Request path:', req.path);
    console.log('Request headers:', req.headers);
    
    // Slack Boltのハンドラーに処理を委譲
    receiver.app(req, res);
};
