import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export default async function handler(req, res) {
  // ENDPOINT GET -> Untuk OpenClaw (Rekap & Cek Izin)
  if (req.method === 'GET') {
    const { nim, kelas, matkul, tanggal, nama, alasan } = req.query;

    let query = supabase
      .from('log_izin')
      .select('nama, nim, kelas, matkul, tanggal_izin, alasan, has_attachment, created_at')
      .order('tanggal_izin', { ascending: false })
      .limit(100);

    if (nim) query = query.eq('nim', String(nim).trim());
    if (kelas) query = query.ilike('kelas', `%${String(kelas).trim()}%`);
    if (matkul) query = query.ilike('matkul', `%${String(matkul).trim()}%`);
    if (nama) query = query.ilike('nama', `%${String(nama).trim()}%`);
    if (alasan) query = query.ilike('alasan', `%${String(alasan).trim()}%`);
    if (tanggal) query = query.eq('tanggal_izin', String(tanggal).trim());

    const { data, error } = await query;

    if (error) {
      return res.status(500).json({ error: 'Gagal mengambil data', detail: error.message });
    }
    return res.status(200).json({ total: data.length, data });
  }

  // 1. Cek method hanya boleh POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method tidak diizinkan. Gunakan POST.' });
  }

  // 2. Cek API Key keamanan dari header x-api-key
  const apiKey = req.headers['x-api-key'];
  if (!process.env.API_SECRET_KEY || apiKey !== process.env.API_SECRET_KEY) {
    return res.status(401).json({ error: 'Unauthorized: API Key tidak valid.' });
  }

  // 3. Ambil payload dari body request
  const {
    nama,
    nim,
    kelas,
    matkul,
    tanggal,
    alasan,
    has_attachment,
    file_id,
    file_type,
    telegram_user_id,
    telegram_username
  } = req.body || {};

  // 4. Validasi field wajib
  if (!nama || !nim || !kelas || !matkul || !tanggal || !alasan) {
    return res.status(400).json({ error: 'Data tidak lengkap.' });
  }

  // 5. Simpan ke tabel log_izin di Supabase
  const { data, error } = await supabase
    .from('log_izin')
    .insert([
      {
        nama: String(nama).trim(),
        nim: String(nim).trim(),
        kelas: String(kelas).trim(),
        matkul: String(matkul).trim(),
        tanggal_izin: tanggal,
        alasan: alasan === 'Sakit' ? 'Sakit' : 'Izin',
        has_attachment: Boolean(has_attachment),
        telegram_file_id: file_id || null,
        telegram_file_type: file_type || null,
        telegram_user_id: telegram_user_id || null,
        telegram_username: telegram_username || null
      }
    ])
    .select()
    .single();

  if (error) {
    return res.status(500).json({ error: 'Gagal menyimpan ke database', detail: error.message });
  }

  return res.status(201).json({
    status: 'success',
    message: 'Izin tercatat',
    data
  });
}

