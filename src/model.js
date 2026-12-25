// 依環境變數選擇模型。金鑰只從環境變數讀取。
export async function createModel(env = process.env) {
  if (env.MODEL === 'fake') {
    const { FakeModel } = await import('../tests/fake-model.js');
    return new FakeModel();
  }
  if (env.MODEL && env.MODEL !== 'anthropic') {
    throw new Error(`不支援 MODEL=${env.MODEL}，可用 anthropic 或 fake`);
  }
  if (!env.ANTHROPIC_API_KEY) {
    throw new Error('缺少環境變數 ANTHROPIC_API_KEY。請設定 .env，或用 MODEL=fake 啟動假模型');
  }
  const { AnthropicModel } = await import('@strands-agents/sdk/models/anthropic');
  return new AnthropicModel({
    apiKey: env.ANTHROPIC_API_KEY,
    modelId: env.MODEL_ID || 'claude-sonnet-5-6',
    maxTokens: 4096,
  });
}
