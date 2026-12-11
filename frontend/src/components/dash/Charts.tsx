import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { monthlyStats } from "@/lib/mock-data";

export function FlowChart() {
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={monthlyStats}>
          <defs>
            <linearGradient id="gc" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--apple)" stopOpacity={0.5} /><stop offset="100%" stopColor="var(--apple)" stopOpacity={0} /></linearGradient>
            <linearGradient id="gp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--golden)" stopOpacity={0.45} /><stop offset="100%" stopColor="var(--golden)" stopOpacity={0} /></linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="month" stroke="var(--muted-foreground)" fontSize={12} tickLine={false} axisLine={false} />
          <YAxis stroke="var(--muted-foreground)" fontSize={12} tickLine={false} axisLine={false} unit=" t" />
          <Tooltip contentStyle={{ borderRadius: 16, border: "1px solid var(--border)" }} />
          <Area type="monotone" dataKey="collected" name="Waste collected" stroke="var(--moss)" fill="url(#gc)" strokeWidth={2} />
          <Area type="monotone" dataKey="produced" name="Fertilizer produced" stroke="var(--golden)" fill="url(#gp)" strokeWidth={2} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
