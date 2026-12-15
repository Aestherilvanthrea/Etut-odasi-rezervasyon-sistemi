const DEMO_USERS = [
  { id: 'stu-1', role: 'student', username: '250710070', password: '123456', name: 'Deniz Furkan Taş', initials: 'DT', studentNo: '250710070', block: 'A Blok · Oda 204' },
  { id: 'stu-2', role: 'student', username: '250710061', password: '123456', name: 'Sümeyye Kazan', initials: 'SK', studentNo: '250710061', block: 'A Blok · Oda 112' },
  { id: 'stu-3', role: 'student', username: '250710033', password: '123456', name: 'Furkan Samet Çayır', initials: 'FÇ', studentNo: '250710033', block: 'B Blok · Oda 308' },
  { id: 'admin-1', role: 'admin', username: 'gorevli', password: 'admin123', name: 'Yurt Görevlisi', initials: 'YG', staffNo: 'GÖREV-01', title: 'A-B-C Blok Salon Sorumlusu' }
];

export async function onRequestPost(context) {
  let body;
  try {
    body = await context.request.json();
  } catch {
    return Response.json({ message: 'Geçersiz istek.' }, { status: 400 });
  }

  const key = String(body?.username ?? '').trim().toLowerCase();
  const password = String(body?.password ?? '');
  const match = DEMO_USERS.find((u) => u.username === key && u.password === password);

  if (!match) {
    return Response.json({ message: 'Kullanıcı adı veya şifre hatalı.' }, { status: 401 });
  }

  const { password: _removed, ...user } = match;
  return Response.json({ user });
}
