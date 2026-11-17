import Image from 'next/image';
import { auth } from '../lib/auth';
import { getVendedorById, getCaptadorById, getUsernameById } from '../lib/data';
import { esSuperAdmin } from '@/app/lib/roles';

function Tarjeta({ imagen, nombre, detalle }: { imagen?: string | null; nombre: string; detalle: string }) {
  return (
    <div className="bg-white p-4 rounded-lg shadow-md w-full h-full max-w-sm flex flex-col items-center justify-center text-center">
      <Image
        src={imagen || '/logo-25.png'}
        alt={nombre}
        width={160}
        height={160}
        className="rounded-full object-cover"
      />
      <h2 className="text-lg font-semibold mt-3 text-gray-800 capitalize">{nombre}</h2>
      <p className="text-sm text-gray-500 capitalize">{detalle}</p>
    </div>
  );
}

export default async function SellerPic() {
  const session = await auth();
  const rol = session?.user?.rol;
  const userId = session?.user?.id;

  if (esSuperAdmin(rol)) {
    return <Tarjeta nombre={`Usuario ${userId}`} detalle="Super usuario" />;
  }

  let userData: { nombre: string; url_imagen?: string | null } | null = null;

  if (rol === 'vendedor' && session?.user?.vendedor_id) {
    userData = await getVendedorById(session.user.vendedor_id);
  }

  if (rol === 'captador' && session?.user?.captador_id) {
    userData = await getCaptadorById(Number(session.user.captador_id));
  }

  if (userData) {
    return <Tarjeta imagen={userData.url_imagen} nombre={userData.nombre} detalle={rol ?? ''} />;
  }

  // Depósito, administración y demás áreas no tienen ficha de vendedor o captador
  const username = userId ? await getUsernameById(userId) : null;

  return <Tarjeta nombre={username ?? `Usuario ${userId ?? ''}`} detalle={rol ?? 'Equipo'} />;
}
