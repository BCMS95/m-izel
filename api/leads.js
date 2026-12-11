import { neon } from '@neondatabase/serverless';

export default async function handler(req, res) {
  const sql = neon(process.env.DATABASE_URL);
  const adminToken = req.headers['x-admin-auth'];
  const isAdmin = adminToken === 'BCMS95:771033';

  try {
    if (req.method === 'GET') {
      const rows = await sql`
        SELECT id, lead_nome, consultor, contato, TO_CHAR(data_registro, 'YYYY-MM-DD') as data_registro 
        FROM leads_mizel 
        ORDER BY data_registro DESC, id DESC
      `;
      return res.status(200).json(rows);
    }

    if (req.method === 'POST') {
      if (!isAdmin) {
        return res.status(403).json({ error: 'Acesso negado. Modo visitante não pode inserir dados.' });
      }

      const { lead_nome, consultor, contato, data_registro } = req.body;

      if (!lead_nome || !consultor || !contato || !data_registro) {
        return res.status(400).json({ error: 'Todos os campos são obrigatórios.' });
      }

      if (!/^\d{11}$/.test(contato)) {
        return res.status(400).json({ error: 'O contato deve conter exatamente 11 dígitos numéricos.' });
      }

      const result = await sql`
        INSERT INTO leads_mizel (lead_nome, consultor, contato, data_registro)
        VALUES (${lead_nome}, ${consultor}, ${contato}, ${data_registro})
        RETURNING *
      `;
      return res.status(201).json(result[0]);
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

    return res.status(405).json({ error: 'Método não permitido' });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Erro interno no banco de dados Neon.' });
  }
}
