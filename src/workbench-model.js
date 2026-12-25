import { z } from 'zod';

export const modelSelectionSchema = z.object({ provider: z.string().min(1).max(160), model: z.string().min(1).max(160), reasoningEffort: z.string().min(1).max(80).optional() }).strict();

/** What the owner picked for drafting replies; anything left out follows the workbench. */
export const modelChoiceSchema = z.object({ provider: z.string().min(1).max(160).optional(), model: z.string().min(1).max(160).optional(), reasoningEffort: z.string().min(1).max(80).optional() }).strict()
  .refine(value => !value.provider === !value.model);

/** @returns the model of this run: the owner's choice, or else what the workbench uses. */
export function chosenModel(ctx, rules, choice) {
  const base = choice?.model ? { success: true, data: { provider: choice.provider, model: choice.model } } : workbenchModel(ctx, rules);
  return base.success && choice?.reasoningEffort ? { success: true, data: { ...base.data, reasoningEffort: choice.reasoningEffort } } : base;
}

/** Models DSH can route to, by provider. One provider that cannot answer does not hide the others. */
export async function modelCatalog(ctx) {
  const llm = ctx.get('llm');
  const groups = await Promise.all((llm?.listProviders() || []).map(async provider => {
    try {
      const models = await Promise.all((await llm.listModels(provider.id)).map(async ({ id, name }) => {
        const { reasoning } = await llm.resolveModelInfo(provider.id, id);
        return { id, name: name || id, efforts: (reasoning?.efforts || []).map(item => ({ id: item.id, name: item.name })), defaultEffort: reasoning?.defaultEffort || null };
      }));
      return { id: provider.id, name: provider.name || provider.id, models };
    } catch { return { id: provider.id, name: provider.name || provider.id, models: [] }; }
  }));
  return groups.filter(group => group.models.length);
}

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
