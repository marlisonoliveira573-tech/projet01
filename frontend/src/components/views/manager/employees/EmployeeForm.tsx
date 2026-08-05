import { useState, useEffect } from "react";
import { ArrowLeft, Check, ChevronRight, Save, Plus } from "lucide-react";
import { useSession } from "@/contexts/SessionContext";
import { upsertEmployee, getRoles } from "@/app/employee-actions";
import { PERMISSIONS, PERMISSIONS_MAP } from "@/lib/permissions";

interface EmployeeFormProps {
  onBack: () => void;
  initialData?: any;
}

export default function EmployeeForm({ onBack, initialData }: EmployeeFormProps) {
  const { user } = useSession();
  const [step, setStep] = useState(1);
  const [hasAccess, setHasAccess] = useState(initialData?.hasSystemAccess || false);
  const [roles, setRoles] = useState<any[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  // Form Data
  const [formData, setFormData] = useState({
    name: initialData?.name || "",
    birthDate: initialData?.birthDate ? new Date(initialData.birthDate).toISOString().split('T')[0] : "",
    cpf: initialData?.cpf || "",
    rg: initialData?.rg || "",
    phone: initialData?.phone || "",
    email: initialData?.email || "",
    
    zipCode: initialData?.zipCode || "",
    address: initialData?.address || "",
    number: initialData?.number || "",
    neighborhood: initialData?.neighborhood || "",
    city: initialData?.city || "",
    state: initialData?.state || "",
    
    roleId: initialData?.roleId || "",
    admissionDate: initialData?.admissionDate ? new Date(initialData.admissionDate).toISOString().split('T')[0] : "",
    salary: initialData?.salary?.toString() || "",
    contractType: initialData?.contractType || "CLT",
    employeeStatus: initialData?.employeeStatus || "ACTIVE",
    
    bank: initialData?.bank || "",
    agency: initialData?.agency || "",
    account: initialData?.account || "",
    pixType: initialData?.pixType || "CPF",
    pixKey: initialData?.pixKey || "",
    
    password: "", // only used if creating new or resetting
  });

  const [customPerms, setCustomPerms] = useState<string[]>(
    initialData?.systemPermissions ? JSON.parse(initialData.systemPermissions) : []
  );

  useEffect(() => {
    if (user?.tenantId) {
      getRoles(user.tenantId, user.id).then(res => {
        if (res.success && res.data) setRoles(res.data);
      });
    }
  }, [user?.tenantId]);

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    if (!formData.name) return alert("O nome é obrigatório!");
    if (hasAccess && !formData.email) return alert("E-mail é obrigatório para acessar o sistema.");
    
    setIsSaving(true);
    
    const payload = {
      ...formData,
      hasSystemAccess: hasAccess,
      systemPermissions: customPerms.length > 0 ? customPerms : undefined
    };

    const res = await upsertEmployee(user!.tenantId, user!.id, initialData?.id || null, payload);
    
    setIsSaving(false);

    if (res.success) {
      onBack();
    } else {
      alert("Erro ao salvar: " + res.error);
    }
  };

  const toggleCustomPerm = (perm: string) => {
    if (customPerms.includes(perm)) {
      setCustomPerms(customPerms.filter(p => p !== perm));
    } else {
      setCustomPerms([...customPerms, perm]);
    }
  };

  const steps = [
    { num: 1, label: "Pessoais" },
    { num: 2, label: "Profissionais" },
    { num: 3, label: "Bancários" },
    { num: 4, label: "Documentos" },
    { num: 5, label: "Acesso" },
  ];

  return (
    <div className="flex flex-col h-full bg-[#060606] animate-in slide-in-from-right-8 duration-300">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="p-2 bg-zinc-900 rounded-lg hover:bg-zinc-800 transition-colors">
            <ArrowLeft size={16} />
          </button>
          <div>
            <h2 className="text-xl font-bold">{initialData ? "Editar Colaborador" : "Novo Colaborador"}</h2>
            <p className="text-sm text-zinc-400">Preencha as informações do funcionário em etapas.</p>
          </div>
        </div>
        
        <button 
          onClick={handleSave} 
          disabled={isSaving}
          className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-500 rounded-xl font-bold text-sm transition-colors shadow-lg shadow-blue-500/20 disabled:opacity-50"
        >
          <Save size={16} />
          {isSaving ? "Salvando..." : "Salvar"}
        </button>
      </div>

      {/* Stepper */}
      <div className="flex items-center gap-2 mb-8 bg-zinc-900/50 p-2 rounded-2xl border border-white/5 overflow-x-auto no-scrollbar">
        {steps.map((s, i) => (
          <div key={s.num} className="flex items-center">
            <button 
              onClick={() => setStep(s.num)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                step === s.num 
                  ? "bg-zinc-800 text-white" 
                  : step > s.num 
                    ? "text-blue-500 hover:bg-zinc-800/50" 
                    : "text-zinc-500 hover:bg-zinc-800/50 hover:text-zinc-300"
              }`}
            >
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${step === s.num ? "bg-white text-black" : step > s.num ? "bg-blue-500/20 text-blue-500" : "bg-zinc-800 text-zinc-400"}`}>
                {step > s.num ? <Check size={12} /> : s.num}
              </div>
              {s.label}
            </button>
            {i < steps.length - 1 && <ChevronRight size={14} className="text-zinc-700 mx-2 shrink-0" />}
          </div>
        ))}
      </div>

      {/* Form Content */}
      <div className="flex-1 overflow-y-auto bg-zinc-900/50 rounded-2xl border border-white/5 p-8">
        
        {step === 1 && (
          <div className="space-y-6 max-w-2xl animate-in fade-in">
            <h3 className="text-lg font-bold mb-4 border-b border-white/10 pb-2">Dados Pessoais</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs uppercase text-zinc-500 font-bold">Nome Completo</label>
                <input type="text" value={formData.name} onChange={e => handleChange('name', e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-blue-500 outline-none transition-colors" placeholder="Ex: João da Silva" />
              </div>
              <div className="space-y-2">
                <label className="text-xs uppercase text-zinc-500 font-bold">Data de Nascimento</label>
                <input type="date" value={formData.birthDate} onChange={e => handleChange('birthDate', e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-blue-500 outline-none transition-colors [color-scheme:dark]" />
              </div>
              <div className="space-y-2">
                <label className="text-xs uppercase text-zinc-500 font-bold">CPF</label>
                <input type="text" value={formData.cpf} onChange={e => handleChange('cpf', e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-blue-500 outline-none transition-colors" placeholder="000.000.000-00" />
              </div>
              <div className="space-y-2">
                <label className="text-xs uppercase text-zinc-500 font-bold">RG</label>
                <input type="text" value={formData.rg} onChange={e => handleChange('rg', e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-blue-500 outline-none transition-colors" placeholder="00.000.000-0" />
              </div>
              <div className="space-y-2">
                <label className="text-xs uppercase text-zinc-500 font-bold">Telefone Celular</label>
                <input type="text" value={formData.phone} onChange={e => handleChange('phone', e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-blue-500 outline-none transition-colors" placeholder="(00) 00000-0000" />
              </div>
              <div className="space-y-2">
                <label className="text-xs uppercase text-zinc-500 font-bold">E-mail Pessoal</label>
                <input type="email" value={formData.email} onChange={e => handleChange('email', e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-blue-500 outline-none transition-colors" placeholder="joao@email.com" />
              </div>
            </div>

            <h3 className="text-lg font-bold mt-8 mb-4 border-b border-white/10 pb-2">Endereço</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <label className="text-xs uppercase text-zinc-500 font-bold">CEP</label>
                <input type="text" value={formData.zipCode} onChange={e => handleChange('zipCode', e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-blue-500 outline-none transition-colors" placeholder="00000-000" />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label className="text-xs uppercase text-zinc-500 font-bold">Logradouro</label>
                <input type="text" value={formData.address} onChange={e => handleChange('address', e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-blue-500 outline-none transition-colors" placeholder="Rua / Avenida" />
              </div>
              <div className="space-y-2">
                <label className="text-xs uppercase text-zinc-500 font-bold">Número</label>
                <input type="text" value={formData.number} onChange={e => handleChange('number', e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-blue-500 outline-none transition-colors" placeholder="123" />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label className="text-xs uppercase text-zinc-500 font-bold">Bairro</label>
                <input type="text" value={formData.neighborhood} onChange={e => handleChange('neighborhood', e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-blue-500 outline-none transition-colors" placeholder="Centro" />
              </div>
            </div>
            
            <div className="flex justify-end pt-4">
              <button onClick={() => setStep(2)} className="px-6 py-3 bg-white text-black rounded-xl font-bold text-sm hover:bg-zinc-200 transition-colors">Avançar</button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6 max-w-2xl animate-in fade-in">
            <h3 className="text-lg font-bold mb-4 border-b border-white/10 pb-2">Dados Profissionais</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2 md:col-span-2">
                <label className="text-xs uppercase text-zinc-500 font-bold">Cargo</label>
                <select value={formData.roleId} onChange={e => handleChange('roleId', e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-blue-500 outline-none transition-colors appearance-none">
                  <option value="">Selecione um cargo customizado (Opcional)</option>
                  {roles.map(r => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-xs uppercase text-zinc-500 font-bold">Data de Admissão</label>
                <input type="date" value={formData.admissionDate} onChange={e => handleChange('admissionDate', e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-blue-500 outline-none transition-colors [color-scheme:dark]" />
              </div>
              <div className="space-y-2">
                <label className="text-xs uppercase text-zinc-500 font-bold">Salário Base (R$)</label>
                <input type="number" step="0.01" value={formData.salary} onChange={e => handleChange('salary', e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-blue-500 outline-none transition-colors" placeholder="0,00" />
              </div>
              <div className="space-y-2">
                <label className="text-xs uppercase text-zinc-500 font-bold">Tipo de Contratação</label>
                <select value={formData.contractType} onChange={e => handleChange('contractType', e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-blue-500 outline-none transition-colors appearance-none">
                  <option value="CLT">CLT</option>
                  <option value="PJ">PJ</option>
                  <option value="FREELANCER">Freelancer</option>
                  <option value="HORISTA">Horista</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-xs uppercase text-zinc-500 font-bold">Status Inicial</label>
                <select value={formData.employeeStatus} onChange={e => handleChange('employeeStatus', e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-blue-500 outline-none transition-colors appearance-none">
                  <option value="ACTIVE">Ativo</option>
                  <option value="VACATION">Férias</option>
                  <option value="INACTIVE">Desligado</option>
                </select>
              </div>
            </div>
            
            <div className="flex justify-between pt-4">
              <button onClick={() => setStep(1)} className="px-6 py-3 bg-zinc-800 text-white rounded-xl font-bold text-sm hover:bg-zinc-700 transition-colors">Voltar</button>
              <button onClick={() => setStep(3)} className="px-6 py-3 bg-white text-black rounded-xl font-bold text-sm hover:bg-zinc-200 transition-colors">Avançar</button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6 max-w-2xl animate-in fade-in">
            <h3 className="text-lg font-bold mb-4 border-b border-white/10 pb-2">Dados Bancários</h3>
            <p className="text-sm text-zinc-400 mb-6">Utilizados para depósitos de salários e vales.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2 md:col-span-2">
                <label className="text-xs uppercase text-zinc-500 font-bold">Banco</label>
                <input type="text" value={formData.bank} onChange={e => handleChange('bank', e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-blue-500 outline-none transition-colors" placeholder="Ex: Nubank, Itaú..." />
              </div>
              <div className="space-y-2">
                <label className="text-xs uppercase text-zinc-500 font-bold">Agência</label>
                <input type="text" value={formData.agency} onChange={e => handleChange('agency', e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-blue-500 outline-none transition-colors" placeholder="0000" />
              </div>
              <div className="space-y-2">
                <label className="text-xs uppercase text-zinc-500 font-bold">Conta (com dígito)</label>
                <input type="text" value={formData.account} onChange={e => handleChange('account', e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-blue-500 outline-none transition-colors" placeholder="000000-0" />
              </div>
              <div className="space-y-2">
                <label className="text-xs uppercase text-zinc-500 font-bold">Tipo de Chave PIX</label>
                <select value={formData.pixType} onChange={e => handleChange('pixType', e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-blue-500 outline-none transition-colors appearance-none">
                  <option value="CPF">CPF / CNPJ</option>
                  <option value="EMAIL">E-mail</option>
                  <option value="PHONE">Celular</option>
                  <option value="RANDOM">Chave Aleatória</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-xs uppercase text-zinc-500 font-bold">Chave PIX</label>
                <input type="text" value={formData.pixKey} onChange={e => handleChange('pixKey', e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-blue-500 outline-none transition-colors" placeholder="Sua chave PIX..." />
              </div>
            </div>
            
            <div className="flex justify-between pt-4">
              <button onClick={() => setStep(2)} className="px-6 py-3 bg-zinc-800 text-white rounded-xl font-bold text-sm hover:bg-zinc-700 transition-colors">Voltar</button>
              <button onClick={() => setStep(4)} className="px-6 py-3 bg-white text-black rounded-xl font-bold text-sm hover:bg-zinc-200 transition-colors">Avançar</button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-6 max-w-2xl animate-in fade-in">
            <h3 className="text-lg font-bold mb-4 border-b border-white/10 pb-2">Documentos</h3>
            <p className="text-sm text-zinc-400 mb-6">Em breve: anexação de arquivos PDF/JPG. Por enquanto pule esta etapa.</p>
            
            <div className="border-2 border-dashed border-zinc-800 rounded-2xl p-10 flex flex-col items-center justify-center text-zinc-500 hover:border-zinc-600 hover:text-zinc-300 transition-colors cursor-pointer bg-zinc-950/50">
              <Plus size={32} className="mb-4" />
              <p className="font-semibold text-sm">Clique para adicionar documentos</p>
              <p className="text-xs mt-1">RG, CPF, Comprovante de Residência, Contrato, etc.</p>
            </div>
            
            <div className="flex justify-between pt-4">
              <button onClick={() => setStep(3)} className="px-6 py-3 bg-zinc-800 text-white rounded-xl font-bold text-sm hover:bg-zinc-700 transition-colors">Voltar</button>
              <button onClick={() => setStep(5)} className="px-6 py-3 bg-white text-black rounded-xl font-bold text-sm hover:bg-zinc-200 transition-colors">Avançar</button>
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-6 max-w-4xl animate-in fade-in">
            <h3 className="text-lg font-bold mb-4 border-b border-white/10 pb-2">Acesso ao Sistema</h3>
            
            <label className="flex items-center gap-3 p-4 bg-zinc-950 rounded-xl border border-zinc-800 cursor-pointer hover:border-blue-500/50 transition-colors">
              <input 
                type="checkbox" 
                className="w-5 h-5 accent-blue-600 rounded" 
                checked={hasAccess} 
                onChange={(e) => setHasAccess(e.target.checked)} 
              />
              <div>
                <p className="font-bold text-sm">Permitir acesso ao sistema (GestorJet)</p>
                <p className="text-xs text-zinc-400">Marque se este colaborador fará login no painel gerencial.</p>
              </div>
            </label>

            {hasAccess && (
              <div className="space-y-8 animate-in fade-in slide-in-from-top-4 duration-500 mt-6 p-6 border border-blue-500/20 bg-blue-500/[0.02] rounded-2xl">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs uppercase text-zinc-500 font-bold text-blue-400">E-mail de Login</label>
                    <input type="email" value={formData.email} onChange={e => handleChange('email', e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-blue-500 outline-none transition-colors" placeholder="acesso@gestorjet.com" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs uppercase text-zinc-500 font-bold text-blue-400">Senha</label>
                    <input type="text" value={formData.password} onChange={e => handleChange('password', e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-blue-500 outline-none transition-colors" placeholder={initialData ? "(Deixe em branco para manter)" : "Digite a senha de acesso"} />
                  </div>
                </div>


              </div>
            )}
            
            <div className="flex justify-between pt-4 max-w-2xl">
              <button onClick={() => setStep(4)} className="px-6 py-3 bg-zinc-800 text-white rounded-xl font-bold text-sm hover:bg-zinc-700 transition-colors">Voltar</button>
              <button onClick={handleSave} disabled={isSaving} className="px-6 py-3 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-500 shadow-lg shadow-blue-500/20 transition-colors flex items-center gap-2 disabled:opacity-50">
                <Save size={16} /> {isSaving ? "Salvando..." : "Salvar Colaborador"}
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
