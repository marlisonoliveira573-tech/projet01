"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { getTenantIdBySlug } from "@/app/actions";
import { useSession } from "@/contexts/SessionContext";
import CustomerView from "@/components/views/CustomerView";
import { Building2 } from "lucide-react";

export default function CustomerSlugPage() {
  const params = useParams();
  const slug = params.slug as string;
  const { setPublicTenantId } = useSession();
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!slug) return;
    getTenantIdBySlug(slug).then(id => {
      if (id) {
        setPublicTenantId(id);
        setNotFound(false);
      } else {
        setNotFound(true);
      }
      setLoading(false);
    });
  }, [slug, setPublicTenantId]);

  if (loading) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#0a0a0a] text-white">
        <div className="w-8 h-8 border-2 border-zinc-800 border-t-zinc-400 rounded-full animate-spin mb-4" />
        <p className="text-zinc-500 font-medium text-sm">Carregando cardápio...</p>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#0a0a0a] text-white p-6 text-center">
        <div className="w-16 h-16 bg-zinc-900 rounded-full flex items-center justify-center mb-4 border border-zinc-800">
          <Building2 size={24} className="text-zinc-600" />
        </div>
        <h1 className="text-xl font-black mb-2">Restaurante Indisponível</h1>
        <p className="text-zinc-500 text-sm max-w-sm">
          Este link não é válido ou o estabelecimento desativou temporariamente o cardápio digital.
        </p>
      </div>
    );
  }

  return <CustomerView />;
}
