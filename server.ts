import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import axios from "axios";
import * as fuzzball from "fuzzball";
import Groq from "groq-sdk";
import dotenv from "dotenv";

dotenv.config();

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY || "" });

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // AI Route: Generate Suppliers using Groq
  app.post("/api/generate-suppliers", async (req, res) => {
    const { company } = req.body;
    console.log(`Generating suppliers via GROQ for: ${company}`);
    if (!company) return res.status(400).json({ error: "Company name is required" });

    try {
      const prompt = `
        Analise a empresa "${company}" e identifique seus prováveis fornecedores em uma pirâmide de suprimentos de 3 níveis:
        - Tier 1 (Sistema Estruturado): Fornecedores de sistemas complexos, módulos ou engenharia integrada.
        - Tier 2 (Subcomponentes): Fornecedores de peças técnicas, componentes específicos ou materiais processadores.
        - Tier 3 (Matéria-Prima Bruta): Fornecedores de materiais básicos, commodities ou insumos primários.

        Responda APENAS um objeto JSON no formato:
        {
          "tiers": [
            { "level": 1, "name": "Tier 1: Sistemas", "items": ["item1", "item2"] },
            { "level": 2, "name": "Tier 2: Componentes", "items": ["item1", "item2"] },
            { "level": 3, "name": "Tier 3: Matéria-Prima", "items": ["item1", "item2"] }
          ]
        }
        Identifique pelo menos 3-4 itens por nível relevantes para o setor da ${company}. Não adicione explicações ou qualquer outro texto.
      `;

      const chatCompletion = await groq.chat.completions.create({
        messages: [{ role: "user", content: prompt }],
        model: "llama-3.3-70b-versatile",
        temperature: 0.2,
      });

      const text = chatCompletion.choices[0]?.message?.content || "";
      console.log("Raw Groq response:", text);

      // JSON extraction
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error("No JSON found in Groq response");
      }
      
      const cleanJson = jsonMatch[0];
      const parsed = JSON.parse(cleanJson);
      if (!parsed.tiers || !Array.isArray(parsed.tiers)) {
        throw new Error("Invalid format in Groq response (missing tiers array)");
      }
      res.json(parsed);
    } catch (error) {
      console.error("Groq AI Error:", error);
      res.status(500).json({ 
        error: "Erro na geração da IA", 
        details: error instanceof Error ? error.message : String(error) 
      });
    }
  });

  // IBGE Proxy & CNAE Search
  let cnaeDataCache: any[] = [];
  app.get("/api/cnaes", async (req, res) => {
    const { query } = req.query;
    console.log(`Searching CNAEs for: ${query}`);
    try {
      if (cnaeDataCache.length === 0) {
        console.log("Fetching CNAE base from IBGE...");
        const response = await axios.get("https://servicodados.ibge.gov.br/api/v2/cnae/subclasses");
        cnaeDataCache = response.data;
      }

      if (!query) return res.json(cnaeDataCache.slice(0, 10));

      const queryNorm = String(query).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

      const matches = cnaeDataCache
        .map((item: any) => {
          const descNorm = item.descricao.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
          const score = fuzzball.partial_ratio(queryNorm, descNorm);
          return { ...item, score };
        })
        .filter((item: any) => item.score > 70)
        .sort((a: any, b: any) => b.score - a.score)
        .slice(0, 5);

      console.log(`Found ${matches.length} CNAE matches`);
      res.json(matches);
    } catch (error) {
      console.error("CNAE Error:", error);
      res.status(500).json({ error: "Failed to fetch CNAEs" });
    }
  });

  // Minha Receita Proxy
  app.get("/api/search-companies", async (req, res) => {
    const { cnae, uf } = req.query;
    console.log(`Searching companies for CNAE ${cnae} in ${uf}`);
    try {
      const response = await axios.get("https://minhareceita.org/search", {
        params: { cnae, uf, limit: 5 },
        timeout: 20000,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        }
      });
      console.log(`Minha Receita found ${response.data?.length || 0} companies`);
      res.json(response.data || []);
    } catch (error) {
      console.error("Minha Receita Error:", error instanceof Error ? error.message : error);
      res.json([]); // Return empty list on failure to keep the flow going
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
