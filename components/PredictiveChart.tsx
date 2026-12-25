'use client';

import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { buildProjection } from '../lib/projection';

interface PredictiveChartProps {
  currentMonthly: number;
  /** Monthly footprint after the actions selected in the simulator */
  reducedMonthly: number;
}

export default function PredictiveChart({ currentMonthly, reducedMonthly }: PredictiveChartProps) {
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    setMounted(true);
  }, []);

  const data = buildProjection(currentMonthly, reducedMonthly, new Date().getFullYear());
  const last = data[data.length - 1];
  const summary = `Projected emissions for ${last.year}: ${last.current} kg CO₂ a year with no change, ${last.withActions} kg with your selected actions.`;

  if (!mounted) {
    return <div className="w-full h-[300px]" />;
  }

  return (
    <div className="w-full h-[300px]" role="img" aria-label={summary}>
      <ResponsiveContainer width="99%" height="100%" minHeight={200} initialDimension={{ width: 500, height: 300 }}>
        <LineChart
          accessibilityLayer={false}
          data={data}
          margin={{
            top: 20,
            right: 30,
            left: 20,
            bottom: 5,
          }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="year" stroke="#0f172a" fontSize={12} fontWeight={700} tickMargin={10} height={45} />
          <YAxis stroke="#0f172a" fontSize={12} fontWeight={700} tickFormatter={(val) => `${val} kg`} />
          <Tooltip 
            contentStyle={{ backgroundColor: '#fff', border: '2px solid black', borderRadius: '12px', boxShadow: '2px 2px 0px 0px #000000', fontWeight: 'bold' }}
            itemStyle={{ fontWeight: 800 }}
          />
          <Legend wrapperStyle={{ fontWeight: 800, fontSize: '12px', paddingTop: '10px' }} />
          <Line type="monotone" dataKey="current" name="No change" stroke="#FF5A60" strokeWidth={4} activeDot={{ r: 8, stroke: '#000', strokeWidth: 2 }} />
          <Line type="monotone" dataKey="withActions" name="With selected actions" stroke="#B288FF" strokeWidth={4} activeDot={{ r: 8, stroke: '#000', strokeWidth: 2 }} />
          <Line type="monotone" dataKey="netZero" name="Net-zero path" stroke="#00CC66" strokeWidth={4} strokeDasharray="5 5" activeDot={{ r: 8, stroke: '#000', strokeWidth: 2 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
