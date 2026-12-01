// Lifecycle evidence: prints the name of each stage when TRACE_LIFECYCLE=true.
export function trace(stage: string) {
  if (process.env.TRACE_LIFECYCLE === 'true') {
    console.log(`[lifecycle] ${stage}`);
  }
}
