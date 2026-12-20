{
  description = "GoList development environment (Node, Chromium for Playwright, PostgreSQL)";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

  outputs = { self, nixpkgs }:
    let
      systems = [ "x86_64-linux" "aarch64-linux" "aarch64-darwin" ];
      forAllSystems = f: nixpkgs.lib.genAttrs systems (system: f nixpkgs.legacyPackages.${system});
    in
    {
      devShells = forAllSystems (pkgs: {
        default = pkgs.mkShell {
          packages = [
            # package.json `engines` needs >= 24.22.1 (first Node 24 release with the Brotli decoder fix).
            pkgs.nodejs_24
            # scripts/local-postgres.sh, repository tests and E2E_BACKEND=postgres.
            pkgs.postgresql
          ];

          # Playwright's own browser download does not run on NixOS; use the Nix
          # Chromium (playwright.config.ts reads PLAYWRIGHT_CHROMIUM_EXECUTABLE).
          # nixpkgs only ships Chromium for Linux.
          shellHook = pkgs.lib.optionalString pkgs.stdenv.hostPlatform.isLinux ''
            export PLAYWRIGHT_CHROMIUM_EXECUTABLE="${pkgs.chromium}/bin/chromium"
          '';
        };
      });
    };
}
