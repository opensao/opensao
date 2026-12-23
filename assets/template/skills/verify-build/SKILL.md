---
name: verify-build
description: Prove that a gameplay, scene or asset change works by running the game. Use before reporting any change as done.
---

# Verify a build

1. Build or open the project from the command line. Stop at the first compile or import error.
2. Run the scene that contains the change for at least 30 seconds.
3. Read the engine log. New errors and new warnings both count as findings.
4. Capture one screenshot that shows the change.
5. Report the command you ran, the result, the screenshot path, and anything you could not check.

If the engine is not available, say so. Do not report the change as verified.
