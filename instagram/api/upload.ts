import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { isAuthenticated } from '../lib/auth.js';
import { error, json } from '../lib/http.js';

// Gera tokens para o navegador enviar a mídia direto ao Vercel Blob
// (sem passar pelo limite de 4,5 MB do corpo das funções).
export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadBody;
  if (body.type === 'blob.generate-client-token' && !isAuthenticated(request)) {
    return error('Não autenticado.', 401);
  }
  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async () => ({
        allowedContentTypes: ['image/jpeg', 'video/mp4', 'video/quicktime'],
        maximumSizeInBytes: 300 * 1024 * 1024,
        addRandomSuffix: true,
      }),
    });
    return json(result);
  } catch (e) {
    return error((e as Error).message, 400);
  }
}
