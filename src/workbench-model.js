import { z } from 'zod';

export const modelSelectionSchema = z.object({ provider: z.string().min(1).max(160), model: z.string().min(1).max(160), reasoningEffort: z.string().min(1).max(80).optional() }).strict();

/** Snapshot DSH's default model; the workbench may override only the effort and never writes back. */
export function workbenchModel(ctx, rules) {
  const selected = modelSelectionSchema.safeParse(ctx?.get('agentDefaultModel')?.currentSelection());
  if (!selected.success || !rules?.reasoningEffort) return selected;
  return { success: true, data: { ...selected.data, reasoningEffort: rules.reasoningEffort } };
}

/** The efforts DSH advertises for its current default model, for the settings form. */
export async function describeWorkbenchModel(ctx, signal) {
  const selected = workbenchModel(ctx);
  if (!selected.success) return { name: null, inherited: null, efforts: [] };
  const { provider, model, reasoningEffort } = selected.data;
  const info = await ctx.get('llm')?.resolveModelInfo(provider, model, signal);
  return {
    name: info?.name || model,
    inherited: reasoningEffort || info?.reasoning?.defaultEffort || null,
    efforts: (info?.reasoning?.efforts || []).map(({ id, name }) => ({ id, name })),
  };
}
