import { useState } from "react";
import { 
  Building2, 
  MapPin, 
  Search, 
  ArrowRight, 
  Box, 
  Cpu, 
  Factory, 
  ChevronDown,
  RotateCcw,
  Loader2,
  AlertCircle
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface Company {
  cnpj: string;
  razao_social: string;
  municipio: string;
  uf: string;
}

interface CnaeItem {
  id: string;
  id_subclasse?: string;
  descricao: string;
  score: number;
  companies?: Record<string, Company[]>;
}

interface Tier {
  level: number;
  name: string;
  items: string[];
  results?: Record<string, CnaeItem[]>;
}

export default function App() {
  const [anchorCompany, setAnchorCompany] = useState("");
  const [states, setStates] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [activeTier, setActiveTier] = useState<number | null>(null);

  const handleSearch = async () => {
    if (!anchorCompany || !states) return;
    
    setIsLoading(true);
    setError(null);
    setTiers([]);
    
    const ufs = states.split(",").map(s => s.trim().toUpperCase());

    try {
      // 1. Generate Tiers & Items via AI
      const aiResponse = await fetch("/api/generate-suppliers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ company: anchorCompany }),
      });
      
      const data = await aiResponse.json();
      
      if (!aiResponse.ok) {
        throw new Error(data.details || data.error || "Erro desconhecido na IA");
      }

      const { tiers: initialTiers } = data;
      setTiers(initialTiers);

      // 2. For each item in each tier, look for CNAEs and Companies
      const updatedTiers = [...initialTiers];

      for (let i = 0; i < updatedTiers.length; i++) {
        const tier = updatedTiers[i];
        tier.results = {};

        for (const itemDesc of tier.items) {
          // Find CNAEs
          const cnaeRes = await fetch(`/api/cnaes?query=${encodeURIComponent(itemDesc)}`);
          if (!cnaeRes.ok) continue;
          const cnaes: CnaeItem[] = await cnaeRes.json();

          for (const cnae of cnaes) {
            cnae.companies = {};
            for (const uf of ufs) {
              const compRes = await fetch(`/api/search-companies?cnae=${cnae.id}&uf=${uf}`);
              if (!compRes.ok) continue;
              const companies: Company[] = await compRes.json();
              cnae.companies[uf] = companies;
            }
          }
          tier.results[itemDesc] = cnaes;
          setTiers([...updatedTiers]); // Update UI incrementally
        }
      }
    } catch (err) {
      console.error(err);
      setError("Ocorreu um erro ao buscar os dados. Verifique a conexão e tente novamente.");
    } finally {
      setIsLoading(false);
    }
  };

  const reset = () => {
    setAnchorCompany("");
    setStates("");
    setTiers([]);
    setError(null);
    setActiveTier(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-blue-100 selection:text-blue-900">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Supply Pyramid
            </h1>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="flex gap-2">
              <input 
                placeholder="Empresa Âncora"
                value={anchorCompany}
                onChange={(e) => setAnchorCompany(e.target.value)}
                className="bg-slate-100 border border-slate-200 rounded-full px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 w-48 transition-all text-slate-900 placeholder:text-slate-400"
                id="anchor-input"
              />
              <input 
                placeholder="MG, SP"
                value={states}
                onChange={(e) => setStates(e.target.value)}
                className="bg-slate-100 border border-slate-200 rounded-full px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 w-24 transition-all uppercase text-slate-900 placeholder:text-slate-400"
                id="uf-input"
              />
              <button 
                onClick={handleSearch}
                disabled={isLoading || !anchorCompany || !states}
                className="bg-blue-600 text-white hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed px-6 py-2 rounded-full font-semibold text-sm transition-all flex items-center gap-2"
                id="search-btn"
              >
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                Buscar
              </button>
            </div>
            {tiers.length > 0 && !isLoading && (
              <button 
                onClick={reset}
                className="p-2 hover:bg-slate-200 rounded-full text-slate-400 hover:text-slate-600 transition-colors"
                title="Limpar busca"
              >
                <RotateCcw className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-12">
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 p-4 rounded-xl flex items-center gap-3 mb-8">
            <AlertCircle className="w-5 h-5" />
            <p className="text-sm font-medium">{error}</p>
          </div>
        )}

        {!tiers.length && !isLoading && (
          <div className="flex flex-col items-center justify-center py-32 text-center">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="w-24 h-24 bg-white rounded-3xl shadow-xl shadow-slate-200 flex items-center justify-center mb-6 border border-slate-100"
            >
              <Factory className="w-10 h-10 text-slate-300" />
            </motion.div>
            <h2 className="text-2xl font-bold mb-2 text-slate-900">Explore a Cadeia de Suprimentos</h2>
            <p className="text-slate-500 max-w-md">
              Digite uma empresa e os estados para visualizar a pirâmide de fornecedores segmentada por Tiers tecnológicos.
            </p>
          </div>
        )}

        {isLoading && !tiers.length && (
          <div className="flex flex-col items-center justify-center py-32 space-y-4">
            <div className="relative">
              <Loader2 className="w-12 h-12 text-blue-600 animate-spin" />
              <div className="absolute inset-0 blur-xl bg-blue-400/20 rounded-full animate-pulse"></div>
            </div>
            <div className="text-center">
              <p className="text-lg font-semibold text-slate-900">Analisando {anchorCompany}...</p>
              <p className="text-sm text-slate-500">A IA está mapeando os fornecedores por nível de integração.</p>
            </div>
          </div>
        )}

        <div className="grid lg:grid-cols-12 gap-12 items-start">
          {/* Pyramid Visualization */}
          {tiers.length > 0 && (
            <div className="lg:col-span-12 xl:col-span-7 flex flex-col gap-2 relative">
              {/* Tier 0 - Company */}
              <div className="flex justify-center mb-12 relative">
                <motion.div 
                  initial={{ y: -20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  className="z-10 bg-white text-slate-900 px-12 py-8 rounded-2xl shadow-xl shadow-slate-200 flex flex-col items-center border border-slate-100 scale-110"
                >
                   <div className="text-[10px] uppercase font-black tracking-[0.2em] text-blue-600 mb-1">Empresa Âncora</div>
                   <div className="text-3xl font-black">{anchorCompany}</div>
                </motion.div>
                <div className="absolute -bottom-12 w-px h-12 bg-gradient-to-b from-slate-200 to-transparent"></div>
              </div>

              {/* Tiers */}
              <div className="space-y-4">
                {tiers.map((tier, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.1 }}
                    className={`relative p-6 rounded-3xl cursor-pointer transition-all border group ${
                      activeTier === tier.level 
                        ? 'bg-white border-blue-500 shadow-xl shadow-blue-500/10' 
                        : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-md'
                    }`}
                    onClick={() => setActiveTier(activeTier === tier.level ? null : tier.level)}
                  >
                    <div className="flex items-center justify-between mb-2">
                       <span className={`text-[10px] uppercase font-bold tracking-widest ${activeTier === tier.level ? 'text-blue-600' : 'text-slate-400'}`}>Nível {tier.level}</span>
                       <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${activeTier === tier.level ? 'rotate-180 text-blue-600' : ''}`} />
                    </div>
                    <div className="flex items-center gap-4 mb-4">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-colors ${activeTier === tier.level ? 'bg-blue-50 text-blue-600' : 'bg-slate-100 text-slate-400'}`}>
                        {tier.level === 1 ? <Cpu className="w-6 h-6" /> : tier.level === 2 ? <Box className="w-6 h-6" /> : <Factory className="w-6 h-6" />}
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-slate-900">{tier.name}</h3>
                        <p className="text-sm text-slate-500">
                          {tier.items.length} categorias identificadas
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex flex-wrap gap-2">
                      {tier.items.map((item, i) => (
                        <span key={i} className="px-3 py-1 bg-slate-50 rounded-full text-xs font-medium border border-slate-100 text-slate-600">
                          {item}
                        </span>
                      ))}
                    </div>

                    {isLoading && !tier.results && (
                      <div className="absolute bottom-0 left-0 w-full h-1 bg-slate-100 overflow-hidden rounded-b-3xl">
                        <motion.div 
                          className="h-full bg-blue-600"
                          animate={{ x: ["-100%", "100%"] }}
                          transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
                        />
                      </div>
                    )}
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {/* Details Sidebar */}
          <div className="lg:col-span-12 xl:col-span-5">
            <AnimatePresence mode="wait">
              {activeTier ? (
                <motion.div
                  key={activeTier}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="space-y-6 bg-white p-8 rounded-[2rem] border border-slate-200 shadow-sm"
                >
                  <div className="flex items-center justify-between pb-6 border-b border-slate-100">
                    <h2 className="text-2xl font-bold text-slate-900">Detalhes: Tier {activeTier}</h2>
                    <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-bold uppercase tracking-wider">
                      {tiers.find(t => t.level === activeTier)?.name.split(':')[1]?.trim() || tiers.find(t => t.level === activeTier)?.name}
                    </span>
                  </div>

                  <div className="space-y-8 mt-6">
                    {tiers.find(t => t.level === activeTier)?.items.map((item, idx) => {
                      const tier = tiers.find(t => t.level === activeTier);
                      const results = tier?.results?.[item] || [];
                      return (
                        <div key={idx} className="space-y-4">
                          <div className="flex items-center gap-2 text-slate-800 font-bold">
                            <ArrowRight className="w-4 h-4 text-blue-600" />
                            <h4>{item}</h4>
                          </div>

                          {results.length === 0 ? (
                            <div className="pl-6 flex items-center gap-2 text-xs text-slate-400">
                              {isLoading ? (
                                <>
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                  <span>Buscando CNAEs e Empresas...</span>
                                </>
                              ) : (
                                <span>Nenhum CNAE encontrado para esta categoria.</span>
                              )}
                            </div>
                          ) : (
                            <div className="pl-6 space-y-5">
                              {results.map((cnae, ci) => (
                                <div key={ci} className="bg-slate-50 border border-slate-200 rounded-2xl p-5 hover:shadow-md transition-shadow group">
                                  <div className="flex justify-between items-start mb-3">
                                    <div className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-tighter bg-white px-2 py-1 rounded-md border border-slate-100 shadow-sm">CNAE {cnae.id_subclasse || cnae.id}</div>
                                    <div className="text-[10px] font-black bg-blue-600 text-white px-2 py-1 rounded-md">
                                      {Math.round(cnae.score)}% MATCH
                                    </div>
                                  </div>
                                  <p className="text-sm font-bold text-slate-800 mb-4 leading-tight group-hover:text-blue-700 transition-colors uppercase">{cnae.descricao}</p>
                                  
                                  <div className="space-y-4 border-t border-slate-200 pt-4">
                                    {cnae.companies && Object.entries(cnae.companies).map(([uf, companiesData]) => {
                                      const companies = (companiesData as Company[]) || [];
                                      return (
                                        <div key={uf} className="space-y-3">
                                          <div className="flex items-center gap-2">
                                            <div className="w-1 h-3 bg-blue-600 rounded-full"></div>
                                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{uf}</span>
                                          </div>
                                          {companies.length > 0 ? (
                                            <div className="space-y-2">
                                              {companies.map((comp, cmi) => (
                                                <div key={cmi} className="bg-white p-3 rounded-xl border border-slate-200 hover:border-blue-300 transition-all group/card shadow-sm cursor-default">
                                                  <div className="text-xs font-bold text-slate-900 truncate group-hover/card:text-blue-600">{comp.razao_social}</div>
                                                  <div className="flex items-center justify-between mt-2">
                                                    <div className="text-[9px] text-slate-400 font-mono tracking-tighter">CNPJ: {comp.cnpj}</div>
                                                    <div className="text-[9px] font-bold text-slate-500 bg-slate-100 px-1.5 rounded uppercase tracking-tighter">{comp.municipio}</div>
                                                  </div>
                                                </div>
                                              ))}
                                            </div>
                                          ) : (
                                            <p className="text-[9px] text-slate-400 bg-slate-100 p-2 rounded-lg italic text-center">Nenhuma empresa ativa encontrada em {uf} para este CNAE.</p>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              ) : (
                tiers.length > 0 && !isLoading && (
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="bg-white border border-slate-200 rounded-[2rem] p-12 text-center shadow-sm"
                  >
                    <div className="w-20 h-20 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-6">
                      <Cpu className="w-10 h-10" />
                    </div>
                    <h3 className="text-xl font-bold text-slate-900 mb-2">Explorar Detalhes</h3>
                    <p className="text-sm text-slate-500 leading-relaxed">
                      Clique em um dos <strong>Tiers</strong> da pirâmide para ver os CNAEs associados e as empresas reais encontradas nos estados selecionados.
                    </p>
                  </motion.div>
                )
              )}
            </AnimatePresence>
          </div>
        </div>
      </main>
    </div>
  );
}
