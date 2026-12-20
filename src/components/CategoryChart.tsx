import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { formatMoney, formatPercent } from '../lib/format';
import type { CategoryLine } from '../lib/report';

/** Gráfico de rosca dos gastos por categoria. */
export default function CategoryChart({ data, totalCents }: { data: CategoryLine[]; totalCents: number }) {
  return (
    <div className="relative h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="totalCents"
            nameKey="name"
            innerRadius="62%"
            outerRadius="95%"
            paddingAngle={data.length > 1 ? 1.5 : 0}
            stroke="none"
            isAnimationActive={false}
          >
            {data.map((d) => (
              <Cell key={d.categoryId} fill={d.color} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value, _name, item) => [
              `${formatMoney(Number(value))} (${formatPercent((item.payload as CategoryLine).percent)})`,
              (item.payload as CategoryLine).name,
            ]}
            contentStyle={{ borderRadius: 12, fontSize: 14 }}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xs text-slate-500">Total</span>
        <span className="text-lg font-bold tabular-nums">{formatMoney(totalCents)}</span>
      </div>
    </div>
  );
}
