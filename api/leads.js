import { neon } from '@neondatabase/serverless';

export default async function handler(req, res) {
  const sql = neon(process.env.DATABASE_URL);
  // Mantém exatamente o mecanismo de autenticação usado pelo projeto original.
  const adminToken = req.headers['x-admin-auth'];
  const isAdmin = adminToken === 'BCMS95:771033';

  try {
    // Adiciona a coluna sem apagar nem recriar os registros existentes.
    // Leads antigos e novos começam como Pendente.
    await sql`ALTER TABLE leads_mizel ADD COLUMN IF NOT EXISTS status_matricula TEXT NOT NULL DEFAULT 'Pendente'`;

    if (req.method === 'GET') {
      const rows = await sql`
        SELECT id, lead_nome, consultor, contato,
               TO_CHAR(data_registro, 'YYYY-MM-DD') as data_registro,
               COALESCE(status_matricula, 'Pendente') AS status_matricula
        FROM leads_mizel
        ORDER BY data_registro DESC, id DESC
      `;
      return res.status(200).json(rows);
    }

    if (req.method === 'POST') {
      if (!isAdmin) {
        return res.status(403).json({ error: 'Acesso negado. Modo visitante não pode inserir dados.' });
      }
      const { lead_nome, consultor, contato, data_registro } = req.body || {};
      if (!lead_nome || !consultor || !contato || !data_registro) {
        return res.status(400).json({ error: 'Todos os campos são obrigatórios.' });
      }
      if (!/^\d{11}$/.test(String(contato))) {
        return res.status(400).json({ error: 'O contato deve conter exatamente 11 dígitos numéricos.' });
      }
      const status = req.body.status_matricula || 'Pendente';
      if (!['Pendente', 'Matrícula realizada'].includes(status)) {
        return res.status(400).json({ error: 'Status de matrícula inválido.' });
      }
      const result = await sql`
        INSERT INTO leads_mizel (lead_nome, consultor, contato, data_registro, status_matricula)
        VALUES (${lead_nome}, ${consultor}, ${contato}, ${data_registro}, ${status})
        RETURNING id, lead_nome, consultor, contato,
                  TO_CHAR(data_registro, 'YYYY-MM-DD') as data_registro,
                  status_matricula
      `;
      return res.status(201).json(result[0]);
    }

    if (req.method === 'PUT') {
      if (!isAdmin) {
        return res.status(403).json({ error: 'Acesso negado. Modo visitante não pode alterar dados.' });
      }
      const { id, status_matricula } = req.body || {};
      if (!id || !['Pendente', 'Matrícula realizada'].includes(status_matricula)) {
        return res.status(400).json({ error: 'Informe um ID e um status de matrícula válido.' });
      }
      const result = await sql`
        UPDATE leads_mizel
        SET status_matricula = ${status_matricula}
        WHERE id = ${id}
        RETURNING id, status_matricula
      `;
      if (!result.length) return res.status(404).json({ error: 'Lead não encontrado.' });
      return res.status(200).json(result[0]);
    }

    if (req.method === 'DELETE') {
      if (!isAdmin) {
        return res.status(403).json({ error: 'Acesso negado. Modo visitante não pode excluir dados.' });
      }
      const { id } = req.query;
      if (!id) return res.status(400).json({ error: 'ID não informado.' });
      await sql`DELETE FROM leads_mizel WHERE id = ${id}`;
      return res.status(200).json({ success: true });
    }

    res.setHeader('Allow', 'GET, POST, PUT, DELETE');
    return res.status(405).json({ error: 'Método não permitido' });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Erro interno no banco de dados Neon.' });
  }
}
