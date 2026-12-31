/** One controller per page. Only the home screen can create a local run. */
export function createGame() {
  let run = null;
  return {
    startLocal() {
      if (run === null) {
        run = {
          runId: crypto.randomUUID(),
          phase: 'character-select',
          players: [
            { id: 'P1', device: '键盘' },
            { id: 'P2', device: '鼠标' },
          ],
        };
      }
      return run;
    },
  };
}
