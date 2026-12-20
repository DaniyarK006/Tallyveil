export function requestQrPayload(uri, demo) {
  return demo ? "Tallyveil synthetic demo. This code does not request a payment." : uri;
}

export function qrGeometry(text, library) {
  const code = new library.QRCode(-1, library.medium);
  code.addData(text);
  code.make();
  const quietZone = 4;
  const modules = code.getModuleCount();
  const commands = [];
  for (let row = 0; row < modules; row += 1) {
    let column = 0;
    while (column < modules) {
      if (!code.isDark(row, column)) {
        column += 1;
        continue;
      }
      const start = column;
      while (column < modules && code.isDark(row, column)) column += 1;
      const width = column - start;
      commands.push(`M${start + quietZone} ${row + quietZone}h${width}v1h-${width}z`);
    }
  }
  return { size: modules + quietZone * 2, path: commands.join("") };
}
