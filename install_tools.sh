#!/bin/bash
set -e

echo "⚡ Starting tool installation for SATHVARA..."

if ! command -v go &> /dev/null; then
    echo "Installing Go..."
    brew install go
fi

if ! command -v pipx &> /dev/null; then
    echo "Installing pipx..."
    brew install pipx
    pipx ensurepath
fi

export GOPATH=$HOME/go
export PATH=$PATH:$GOPATH/bin

echo "Installing Go-based bug bounty tools..."
go install -v github.com/projectdiscovery/subfinder/v2/cmd/subfinder@latest || true
go install -v github.com/projectdiscovery/httpx/cmd/httpx@latest || true
go install -v github.com/projectdiscovery/nuclei/v3/cmd/nuclei@latest || true
go install -v github.com/projectdiscovery/katana/cmd/katana@latest || true
go install -v github.com/lc/gau/v2/cmd/gau@latest || true
go install -v github.com/hahwul/dalfox/v2@latest || true
go install -v github.com/tomnomnom/waybackurls@latest || true
go install -v github.com/tomnomnom/assetfinder@latest || true
go install -v github.com/tomnomnom/anew@latest || true
go install -v github.com/tomnomnom/gf@latest || true
go install -v github.com/jaeles-project/gospider@latest || true
go install -v github.com/devanshbatham/freq@latest || true

echo "Installing Python-based tools..."
pipx install uro || true

echo "Setting up Nuclei templates..."
nuclei -update-templates || true

echo "Setting up GF patterns..."
mkdir -p ~/.gf
if [ ! -d "$HOME/.gf-patterns" ]; then
    git clone https://github.com/1ndianl33t/Gf-Patterns ~/.gf-patterns || true
fi
cp ~/.gf-patterns/*.json ~/.gf/ 2>/dev/null || true

echo ""
echo "✅ Tools installed to ~/go/bin/ (and pipx paths). Make sure they are in your PATH."
echo "If you use zsh, we can add it for you:"
echo "export PATH=\$PATH:\$HOME/go/bin" >> ~/.zshrc

source ~/.zshrc || true
echo "Done!"
