#!/bin/bash
cd "$(dirname "$0")"
node src/index.js auth youtube
node src/index.js sync
echo ""
echo "Appuyez sur une touche pour fermer..."
read -n 1
