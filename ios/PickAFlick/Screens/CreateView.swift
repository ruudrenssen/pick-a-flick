import SwiftUI

/// Create a Session: name, region, services, Kids Mode and Shuffle.
struct CreateView: View {
    @Environment(AppModel.self) private var app
    @Environment(LanguageStore.self) private var language

    @State private var nickname = ""
    @State private var region = ""
    @State private var regions: [Region] = []
    @State private var services: [Provider]?
    @State private var selected: Set<Int> = []
    @State private var kidsMode = true
    @State private var shuffle = false
    @State private var busy = false
    @State private var error: APIError?
    @FocusState private var nicknameFocused: Bool

    /// Kids Mode is hidden where the region has no rating cap, and then sent as false.
    private var kidsAvailable: Bool { regions.first { $0.code == region }?.kidsMode ?? false }
    private var canSubmit: Bool {
        !busy && !selected.isEmpty && !nickname.trimmingCharacters(in: .whitespaces).isEmpty
    }

    var body: some View {
        let t = language.labels
        ScreenCard(theme: .create) {
            Title(.create, label: t.t("create.title"))
            // The artwork fills the space above the form, as on the web.
            Spacer(minLength: Size.l5)
            FieldCard(label: t.t("create.nickname")) {
                TextField(t.t("create.nicknameDefault"), text: $nickname)
                    .onChange(of: nickname) { _, new in if new.count > 24 { nickname = String(new.prefix(24)) } }
                    .focused($nicknameFocused)
                    .submitLabel(.done)
                    .onSubmit { nicknameFocused = false }
                    .accessibilityIdentifier("create.nickname")
            }
            FieldCard(label: t.t("create.region")) {
                // Full width with the chevron at the trailing edge, like the web's select.
                Menu {
                    Picker(t.t("create.region"), selection: $region) {
                        ForEach(regions, id: \.code) { r in
                            Text(regionName(r)).tag(r.code)
                        }
                    }
                } label: {
                    HStack {
                        Text(regions.first { $0.code == region }.map(regionName) ?? region)
                        Spacer()
                        Image(systemName: "chevron.down").font(.system(size: Size.s1, weight: .semibold))
                    }
                    .contentShape(Rectangle())
                }
                .accessibilityLabel(t.t("create.region"))
                .accessibilityValue(regions.first { $0.code == region }?.name ?? region)
                .accessibilityIdentifier("create.region")
            }
            if let services {
                Services(services: services, selected: $selected)
            } else {
                Text(t.t("common.loading")).font(.plex(Size.s1))
            }
            if kidsAvailable {
                ToggleCard(label: t.t("create.kids"), isOn: $kidsMode)
            }
            ToggleCard(label: t.t("create.shuffle"), isOn: $shuffle)
            if let error {
                ErrorMessage(error: error)
            }
        } bottom: {
            Button(busy ? t.t("common.loading") : t.t("create.submit")) { Task { await submit() } }
                .actionButton(.primary)
                .disabled(!canSubmit)
                .accessibilityIdentifier("create.submit")
        }
        .appToolbar()
        .task { await loadRegions() }
        .task(id: region) { await loadServices() }
    }

    private func regionName(_ r: Region) -> String {
        [flagEmoji(r.code), r.name].filter { !$0.isEmpty }.joined(separator: " ")
    }

    private func loadRegions() async {
        do {
            regions = try await app.api().regions()
            if region.isEmpty {
                let preferred = language.language.split(separator: "-").dropFirst().first.map(String.init) ?? "US"
                region = regions.contains { $0.code == preferred } ? preferred : (regions.first?.code ?? "US")
            }
        } catch {
            self.error = APIError(error)
        }
    }

    /// Services and Kids Mode are per region, so a new region starts clean.
    private func loadServices() async {
        guard !region.isEmpty else { return }
        services = nil
        selected = []
        do {
            services = try await app.api().providers(region: region)
        } catch {
            self.error = APIError(error)
        }
    }

    private func submit() async {
        busy = true
        error = nil
        do {
            let settings = Settings(region: region, providers: Array(selected).sorted(), kidsMode: kidsAvailable && kidsMode, shuffle: shuffle)
            let created = try await app.api().create(nickname: nickname.trimmingCharacters(in: .whitespaces), language: language.language, settings: settings)
            app.tokens.save(created.token, for: created.session.code)
            app.open(created.session.code)
        } catch {
            self.error = APIError(error)
            busy = false
        }
    }
}
