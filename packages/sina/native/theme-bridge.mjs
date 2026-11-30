/** Forward the real DSH theme's resolved colorScheme, including System mode. */
export function bindDshTheme(ctx, receiver, readPalette) {
  function publish(snapshot=ctx.theme.getTheme()) {
    const colorScheme=snapshot?.active?.colorScheme;
    if(!['dark','light'].includes(colorScheme))throw new Error('DSH returned an unsupported resolved color scheme.');
    receiver({colorScheme,...(readPalette?readPalette():{})});
  }
  publish();
  return ctx.on('theme/change',publish);
}
