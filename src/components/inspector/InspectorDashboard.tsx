import { PolicyLevers } from './PolicyLevers';
import { PortfolioBacktester } from './PortfolioBacktester';
import { FldgWaterfall } from './FldgWaterfall';
import { UnitEconomics } from './UnitEconomics';
import { AuditLog } from './AuditLog';

export function InspectorDashboard() {
  return (
    <div className="space-y-6">
      <PolicyLevers />
      <PortfolioBacktester />
      <FldgWaterfall />
      <UnitEconomics />
      <AuditLog />
    </div>
  );
}
