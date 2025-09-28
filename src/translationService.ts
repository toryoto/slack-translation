import OpenAI from 'openai';
import { TranslationRequest, TranslationResult, TranslationError } from './types';
import { Config } from './config';

export class TranslationService {
  private openai: OpenAI;

  constructor() {
    if (!Config.bot.openaiApiKey) {
      throw new Error('OPENAI_API_KEY が設定されていません');
    }

    this.openai = new OpenAI({
      apiKey: Config.bot.openaiApiKey
    });
  }

  public async translateText(request: TranslationRequest): Promise<TranslationResult> {
    try {
      const { text, targetLanguage } = request;

      if (!text || text.trim() === '') {
        throw new TranslationError('翻訳対象のテキストが空です', text, targetLanguage);
      }

      const targetLanguageName = this.getLanguageName(targetLanguage);
      
      const prompt = this.createTranslationPrompt(text, targetLanguageName);

      const completion = await this.openai.chat.completions.create({
        model: Config.bot.openaiModel,
        messages: [
          {
            role: 'system',
            content: 'あなたは高精度な翻訳AIです。指示に従って翻訳を行い、JSON形式で結果を返してください。'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.1,
        max_tokens: 1000
      });

      const response = completion.choices[0]?.message?.content;
      if (!response) {
        throw new TranslationError('GPTからの応答が空です', text, targetLanguage);
      }

      const result = this.parseGPTResponse(response, text, targetLanguage);
      
      if (result.sourceLanguage === targetLanguage) {
        throw new TranslationError(
          '元の言語と翻訳先言語が同じです',
          text,
          targetLanguage
        );
      }

      return result;

    } catch (error) {
      if (error instanceof TranslationError) {
        throw error;
      }

      const errorMessage = error instanceof Error ? error.message : String(error);
      throw new TranslationError(
        `GPT翻訳エラー: ${errorMessage}`,
        request.text,
        request.targetLanguage
      );
    }
  }

  private createTranslationPrompt(text: string, targetLanguageName: string): string {
    return `
以下のテキストを${targetLanguageName}に翻訳してください。
また、元のテキストの言語も検出してください。

翻訳対象テキスト: "${text}"

以下のJSON形式で回答してください：
{
  "sourceLanguage": "検出した元言語のコード（例: en, jaなど）",
  "translatedText": "翻訳されたテキスト",
  "confidence": "翻訳の信頼度（0-1の数値）"
}

注意事項：
- 自然で読みやすい翻訳を心がけてください
- 文脈を考慮して適切な表現を選択してください
- JSON形式以外は出力しないでください
`;
  }

  /**
   * GPTの応答を解析
   */
  private parseGPTResponse(response: string, originalText: string, targetLanguage: string): TranslationResult {
    try {
      // JSONを抽出（```json ブロックがある場合に対応）
      const jsonMatch = response.match(/```json\s*(\{[\s\S]*?\})\s*```/) || response.match(/(\{[\s\S]*?\})/);
      const jsonStr = jsonMatch ? jsonMatch[1] : response;
      
      const parsed = JSON.parse(jsonStr);

      if (!parsed.translatedText || !parsed.sourceLanguage) {
        throw new Error('必要なフィールドが不足しています');
      }

      return {
        originalText,
        translatedText: parsed.translatedText,
        sourceLanguage: parsed.sourceLanguage,
        targetLanguage
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      throw new TranslationError(
        `GPT応答の解析エラー: ${errorMessage}`,
        originalText,
        targetLanguage
      );
    }
  }

  /**
   * 言語コードから言語名を取得
   */
  private getLanguageName(languageCode: string): string {
    const languageNames: { [key: string]: string } = {
      'en': '英語',
      'ja': '日本語'
    };

    return languageNames[languageCode] || languageCode;
  }

  /**
   * 言語検出のみ実行
   */
  public async detectLanguage(text: string): Promise<string> {
    try {
      const prompt = `
以下のテキストの言語を検出してください：

"${text}"

言語コード（例: en, jaなど）のみを回答してください。
`;

      const completion = await this.openai.chat.completions.create({
        model: Config.bot.openaiModel,
        messages: [
          {
            role: 'system', 
            content: 'あなたは言語検出の専門家です。テキストの言語を正確に判定してください。'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0,
        max_tokens: 10
      });

      const response = completion.choices[0]?.message?.content?.trim();
      return response || 'unknown';

    } catch (error) {
      console.error('言語検出エラー:', error);
      return 'unknown';
    }
  }

  /**
   * 複数の言語に一括翻訳
   */
  public async translateToMultipleLanguages(
    text: string,
    targetLanguages: string[]
  ): Promise<TranslationResult[]> {
    const promises = targetLanguages.map(language =>
      this.translateText({ text, targetLanguage: language })
    );

    try {
      return await Promise.all(promises);
    } catch (error) {
      // 部分的な成功も許可する場合の実装
      const results = await Promise.allSettled(promises);
      return results
        .filter((result): result is PromiseFulfilledResult<TranslationResult> => 
          result.status === 'fulfilled'
        )
        .map(result => result.value);
    }
  }
}