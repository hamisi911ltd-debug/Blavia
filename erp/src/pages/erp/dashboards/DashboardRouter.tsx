import { useAuth } from "@/contexts/AuthContext";
import { getBusinessType, type DashboardKey } from "@/lib/businessTypes";
import ErpDashboard from "@/pages/erp/ErpDashboard";
import RetailDashboard from "./RetailDashboard";
import RestaurantDashboard from "./RestaurantDashboard";
import ServicesDashboard from "./ServicesDashboard";
import GenericDashboard from "./GenericDashboard";

const DASHBOARDS: Record<DashboardKey, React.ComponentType> = {
  logistics: ErpDashboard,
  retail: RetailDashboard,
  restaurant: RestaurantDashboard,
  services: ServicesDashboard,
  generic: GenericDashboard,
};

// Single entry point mounted at /home — picks the dashboard component for
// whichever business type this business picked in Onboarding. Falls back to
// the original Speedmove/logistics dashboard when there's no business yet
// (e.g. briefly during the auth bootstrap) so existing users see no change.
const DashboardRouter = () => {
  const { business } = useAuth();
  const type = getBusinessType(business?.business_type);
  const Dashboard = DASHBOARDS[type.dashboard] ?? GenericDashboard;
  return <Dashboard />;
};

export default DashboardRouter;
