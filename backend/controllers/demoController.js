import ApiError from '../utils/ApiError.js'
import asyncHandler from '../utils/asyncHandler.js'
import { initializeDemoWorkspace, loadAdaptiveDemoScenario, resetDemoWorkspace } from '../services/demoService.js'
import { requireDemoUser, sendData } from '../services/resourceService.js'

export const initializeDemo = asyncHandler(async (_req, res) => {
  const workspace = await initializeDemoWorkspace()
  return sendData(res, workspace, 200, { mode: 'demo', message: 'Synthetic PrepMate demo workspace is ready.' })
})

export const resetDemo = asyncHandler(async (req, res) => {
  if (req.body?.confirmation !== 'RESET_DEMO_DATA') throw new ApiError(400, 'To confirm cleanup, send confirmation: RESET_DEMO_DATA.')
  const result = await resetDemoWorkspace()
  return res.json({ success: true, mode: 'demo', message: 'Demo records were removed.', data: result })
})

export const loadAdaptiveScenario = asyncHandler(async (req, res) => {
  await requireDemoUser(req.body.userId, req.demoUserId)
  const scenario = await loadAdaptiveDemoScenario(req.demoUserId)
  return sendData(res, scenario, 200, { mode: 'demo', message: 'Loaded five clearly labelled synthetic sessions and feedback records.' })
})
