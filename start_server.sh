#!/bin/bash

# ===== StudyMate AI - Mac & Linux Quick Start =====
# This script starts a local web server for StudyMate AI

echo ""
echo "╔════════════════════════════════════════════╗"
echo "║     StudyMate AI - Quick Start Server       ║"
echo "╚════════════════════════════════════════════╝"
echo ""

# Get script directory
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$SCRIPT_DIR"

# Check for Python 3
if command -v python3 &> /dev/null; then
    PYTHON="python3"
    echo "✓ Found Python 3"
# Check for Python 2 (fallback)
elif command -v python &> /dev/null; then
    PYTHON="python"
    echo "✓ Found Python 2"
else
    echo "❌ Error: Python is not installed"
    echo ""
    echo "To fix this:"
    echo ""
    echo "  macOS (Homebrew):"
    echo "    brew install python3"
    echo ""
    echo "  macOS (Official):"
    echo "    Visit https://www.python.org/downloads/"
    echo ""
    echo "  Ubuntu/Debian:"
    echo "    sudo apt-get install python3"
    echo ""
    echo "  Fedora/RHEL:"
    echo "    sudo dnf install python3"
    echo ""
    echo "  Arch:"
    echo "    sudo pacman -S python"
    echo ""
    exit 1
fi

# Start server
echo ""
echo "✓ Starting web server..."
echo ""
echo "📍 StudyMate AI is running at:"
echo "   🌐 Local:    http://localhost:8000"
echo "   🖥️  This PC:  http://127.0.0.1:8000"
echo ""
echo "📱 To access from another device on same WiFi:"
echo "   1. Open Terminal"
echo "   2. Type: ipconfig getifaddr en0"
echo "   3. Visit: http://[YOUR-IP]:8000"
echo ""
echo "Mac Users:"
echo "   Run this to open StudyMate in Safari:"
echo "   open http://localhost:8000"
echo ""
echo "⌨️  Press Ctrl+C to stop the server"
echo ""
echo "════════════════════════════════════════════"
echo ""

# Start the server
$PYTHON -m http.server 8000

if [ $? -ne 0 ]; then
    echo ""
    echo "❌ Server failed to start"
    echo "Try running with sudo if needed:"
    echo "  sudo $PYTHON -m http.server 8000"
    exit 1
fi
