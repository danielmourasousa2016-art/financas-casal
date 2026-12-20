# Finanças do Casal

App web instalável (PWA) para um casal lançar gastos, cada um no seu celular, com sincronização em tempo real, funcionamento offline, categorização automática e relatórios em PDF/CSV.

- **Guia de instalação para não programadores:** [docs/GUIA.md](docs/GUIA.md)
- **Como testar cada etapa:** [docs/COMO-TESTAR.md](docs/COMO-TESTAR.md)
- **Banco de dados (rodar no Supabase):** [supabase/schema.sql](supabase/schema.sql)

## Tecnologia
React 19 + TypeScript + Tailwind CSS 4 + Vite 8, `vite-plugin-pwa`, Supabase (Auth, Postgres com RLS, Realtime), Dexie (IndexedDB), Recharts, jsPDF. Testes com Vitest.

## Estrutura
```
supabase/schema.sql          tabelas, gatilhos, funções (criar família, convite, entrar) e RLS
src/lib/
  categorize/                categorização: normalização, dicionário, correções aprendidas, gancho para IA
  report.ts                  cálculos do relatório (funções puras, testadas)
  export.ts                  PDF, CSV e compartilhamento
  db.ts / sync.ts / merge.ts base local, envio/recebimento e tempo real
  repo.ts                    gravações (sempre locais primeiro, depois sincroniza)
  dates.ts / format.ts       fuso America/Sao_Paulo, R$ 1.234,56, DD/MM/AAAA
src/pages/                   telas
src/components/              componentes reutilizáveis
```

## Decisões principais
- Valores em centavos (inteiro) no banco e em todos os cálculos.
- Datas de gasto como `date` (AAAA-MM-DD) calculadas no fuso de São Paulo.
- O ID de cada gasto é gerado no aparelho: reenvio offline é `upsert` e nunca duplica.
- Exclusão lógica (`deleted_at`), para que o outro aparelho saiba da exclusão.
- Conflitos: vale a edição mais recente (`updated_at`), garantido também por gatilho no banco.
- Só a URL e a chave pública do Supabase ficam no frontend; nenhuma chave secreta.

## Comandos
```bash
npm install
npm run dev      # desenvolvimento
npm test         # testes
npm run build    # produção (pasta dist/)
```
