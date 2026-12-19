import {
  Activity,
  BarChart3,
  Database,
  FlaskConical,
  LayoutDashboard,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  title: string;
  url: "/" | "/datasets" | "/preprocessing" | "/ml-lab" | "/prediction" | "/analytics";
  icon: LucideIcon;
  summary: string;
}

export const NAV_ITEMS: NavItem[] = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard, summary: "Project overview" },
  { title: "NWB Dataset Explorer", url: "/datasets", icon: Database, summary: "Upload and inspect NWB sessions" },
  { title: "Data Preprocessing", url: "/preprocessing", icon: SlidersHorizontal, summary: "Baseline, ΔF/F and trial alignment" },
  { title: "ML Lab", url: "/ml-lab", icon: FlaskConical, summary: "Train and tune regression models" },
  { title: "Response Prediction", url: "/prediction", icon: Activity, summary: "Predict ΔF/F for a stimulation protocol" },
  { title: "Analytics & Reports", url: "/analytics", icon: BarChart3, summary: "Compare models and export reports" },
];
