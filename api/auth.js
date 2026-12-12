import { createHmac, timingSafeEqual } from 'node:crypto';

function compararSeguro(valorA, valorB) {
  const a = Buffer.from(String(valorA || ''));
  const b = Buffer.from(String(valorB || ''));
  return a.length === b.length && timingSafeEqual(a, b);
}

export default async function handler(req, res) {
  const usuarioAdmin = process.env.ADMIN_USER;
  const senhaAdmin = process.env.ADMIN_PASSWORD;
  const segredo = process.env.SESSION_SECRET;

  if (!usuarioAdmin || !senhaAdmin || !segredo) {
    return res.status(500).json({ error: 'Configure ADMIN_USER, ADMIN_PASSWORD e SESSION_SECRET nas variáveis de ambiente da Vercel.' });
  }

  if (req.method === 'POST') {
    const { usuario, senha } = req.body || {};
    if (!compararSeguro(usuario, usuarioAdmin) || !compararSeguro(senha, senhaAdmin)) {
      return res.status(401).json({ error: 'Login ou senha incorretos. Verifique as credenciais.' });
    }
    const expiracao = String(Date.now() + 8 * 60 * 60 * 1000);
    const assinatura = createHmac('sha256', segredo).update(expiracao).digest('hex');
    res.setHeader('Set-Cookie', `m_izel_session=${expiracao}.${assinatura}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800`);
    return res.status(200).json({ success: true });
  }

  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', 'm_izel_session=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0');
    return res.status(200).json({ success: true });
  }

  res.setHeader('Allow', 'POST, DELETE');
  return res.status(405).json({ error: 'Método não permitido.' });
}
