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

          # - A stable data directory for scripts/local-postgres.sh: its default lives
          #   under $TMPDIR, which every `nix develop` invocation sets to a fresh
          #   directory, so a later run could not find (or stop) the cluster an
          #   earlier one started and would fail on the busy port.
          # - Playwright's own browser download does not run on NixOS; use the Nix
          #   Chromium (playwright.config.ts reads PLAYWRIGHT_CHROMIUM_EXECUTABLE).
          #   nixpkgs only ships Chromium for Linux.
          shellHook = ''
            export GOLIST_PGDATA="''${GOLIST_PGDATA:-''${XDG_RUNTIME_DIR:-/tmp}/golist-pg-''${GOLIST_PGPORT:-55432}}"
          '' + pkgs.lib.optionalString pkgs.stdenv.hostPlatform.isLinux ''
            export PLAYWRIGHT_CHROMIUM_EXECUTABLE="${pkgs.chromium}/bin/chromium"
          '';
        };
      });
    };
}
