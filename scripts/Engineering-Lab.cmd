@rem Start Engineering Lab setup and one optional task from an extracted folder.
@echo off
chcp 65001 >nul
echo Setup will install missing Codex and Claude CLIs through npm and request sign-in.
echo Starting a task sends your request to Codex and its changes to Claude for review.
echo Press Ctrl+C to cancel. Use only a trusted Engineering Lab checkout.
node "%~dp0local-team.mjs" --interactive
pause
