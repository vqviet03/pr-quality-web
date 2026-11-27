import { Route, Routes } from 'react-router-dom';
import { RunList } from './RunList';
import { NewRun } from './NewRun';
import { RunDetail, RunLogs } from './RunDetail';
import { RunnerPools } from './RunnerPools';
import { Runbox } from './runbox/Runbox';

/** Execution module: verification runs, logs, runner pools and the server-side Runbox. Mounted at /runs/* and /activity/*. */
export default function RunsModule() {
  return (
    <Routes>
      <Route index element={<RunList />} />
      <Route path="runner-pools" element={<RunnerPools />} />
      <Route path="new" element={<NewRun />} />
      <Route path=":id" element={<RunDetail />} />
      <Route path=":id/logs" element={<RunLogs />} />
      <Route path=":id/preview" element={<Runbox />} />
    </Routes>
  );
}
