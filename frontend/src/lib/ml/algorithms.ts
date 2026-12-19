// Algorithm catalogue for the ML Lab. Starting values are scikit-learn's own defaults;
// the backend receives whatever the researcher sets.
import type { Algorithm, HyperparameterValue } from "@/lib/api/types";

export type HyperparameterSpec =
  | {
      key: string;
      label: string;
      kind: "number";
      default: number | null;
      min: number;
      max?: number;
      step: number;
      /** When true, an empty field is sent as null (scikit-learn "None"). */
      nullable?: boolean;
      hint?: string;
    }
  | { key: string; label: string; kind: "select"; default: string; options: string[]; hint?: string };

export interface AlgorithmSpec {
  id: Algorithm;
  name: string;
  estimator: string;
  summary: string;
  hyperparameters: HyperparameterSpec[];
}

export const ALGORITHMS: AlgorithmSpec[] = [
  {
    id: "random_forest",
    name: "Random Forest",
    estimator: "sklearn.ensemble.RandomForestRegressor",
    summary: "Bagged decision trees. Robust to feature scaling; reports feature importances.",
    hyperparameters: [
      { key: "n_estimators", label: "Trees", kind: "number", default: 100, min: 1, step: 10 },
      {
        key: "max_depth",
        label: "Max depth",
        kind: "number",
        default: null,
        min: 1,
        step: 1,
        nullable: true,
        hint: "Empty = unlimited",
      },
      { key: "min_samples_split", label: "Min samples split", kind: "number", default: 2, min: 2, step: 1 },
      { key: "min_samples_leaf", label: "Min samples leaf", kind: "number", default: 1, min: 1, step: 1 },
    ],
  },
  {
    id: "svr",
    name: "Support Vector Regression",
    estimator: "sklearn.svm.SVR",
    summary: "Kernel-based regression. Sensitive to scaling; normalise features first.",
    hyperparameters: [
      { key: "kernel", label: "Kernel", kind: "select", default: "rbf", options: ["rbf", "linear", "poly", "sigmoid"] },
      { key: "C", label: "C (regularisation)", kind: "number", default: 1, min: 0.001, step: 0.1 },
      { key: "epsilon", label: "Epsilon", kind: "number", default: 0.1, min: 0, step: 0.01 },
      { key: "gamma", label: "Gamma", kind: "select", default: "scale", options: ["scale", "auto"] },
    ],
  },
  {
    id: "gradient_boosting",
    name: "Gradient Boosting",
    estimator: "sklearn.ensemble.GradientBoostingRegressor",
    summary: "Sequentially boosted shallow trees. Reports feature importances.",
    hyperparameters: [
      { key: "n_estimators", label: "Boosting stages", kind: "number", default: 100, min: 1, step: 10 },
      { key: "learning_rate", label: "Learning rate", kind: "number", default: 0.1, min: 0.001, step: 0.01 },
      { key: "max_depth", label: "Max depth", kind: "number", default: 3, min: 1, step: 1 },
      { key: "subsample", label: "Subsample", kind: "number", default: 1, min: 0.1, max: 1, step: 0.05 },
    ],
  },
];

export function algorithmSpec(id: Algorithm): AlgorithmSpec {
  return ALGORITHMS.find((a) => a.id === id) ?? ALGORITHMS[0]!;
}

export function defaultHyperparameters(id: Algorithm): Record<string, HyperparameterValue> {
  return Object.fromEntries(algorithmSpec(id).hyperparameters.map((h) => [h.key, h.default]));
}
