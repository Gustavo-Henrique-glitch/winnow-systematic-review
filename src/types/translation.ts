/**
 * Shape of a Bergamot TranslationModel's raw file buffers, as persisted
 * to/from the on-disk cache in Electron's userData directory (Fase M4)
 * so the ~17-22MB EN→PT model is only ever downloaded once per
 * machine, not once per app launch.
 */
export interface SerializedTranslationModel {
  model: ArrayBuffer;
  shortlist: ArrayBuffer;
  vocabs: ArrayBuffer[];
  qualityModel?: ArrayBuffer;
  config?: Record<string, unknown>;
}
