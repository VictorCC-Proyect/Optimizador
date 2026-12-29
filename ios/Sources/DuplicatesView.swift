import SwiftUI
import Photos

struct DuplicatesView: View {
    @EnvironmentObject private var scanner: DuplicateScanner
    @State private var confirmDelete = false
    @State private var preview: PhotoItem?

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 14) {
                    PhotoPermissionGate {
                        controls
                        if let message = scanner.lastMessage {
                            Label(message, systemImage: "checkmark.circle")
                                .font(.footnote)
                                .foregroundStyle(Theme.green)
                                .card()
                        }
                        ForEach(scanner.groups) { group in
                            GroupCard(group: group, preview: $preview)
                        }
                    }
                }
                .padding()
                .padding(.bottom, scanner.selectedCount > 0 ? 80 : 0)
            }
            .background(Theme.bg)
            .navigationTitle("Duplicadas")
            .overlay(alignment: .bottom) { deleteBar }
            .sheet(item: $preview) { item in PhotoPreview(item: item) }
            .alert("¿Borrar \(scanner.selectedCount) fotos?", isPresented: $confirmDelete) {
                Button("Borrar", role: .destructive) { Task { await scanner.deleteSelected() } }
                Button("Cancelar", role: .cancel) {}
            } message: {
                Text("Se moverán a \"Eliminado recientemente\" (puedes recuperarlas durante 30 días). Liberarás unos \(Fmt.bytes(scanner.selectedBytes)).")
            }
        }
    }

    private var controls: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Encuentra fotos repetidas o casi iguales (ráfagas, varias tomas de lo mismo, capturas guardadas dos veces) y elijo la mejor de cada grupo por nitidez, luz y caras.")
                .font(.subheadline)
                .foregroundStyle(Theme.muted)

            Text("¿Qué fotos reviso?").font(.subheadline.weight(.semibold))
            Picker("Periodo", selection: $scanner.scope) {
                ForEach(DuplicateScanner.Scope.allCases) { Text($0.rawValue).tag($0) }
            }
            .pickerStyle(.segmented)
            .disabled(scanner.isScanning)

            VStack(alignment: .leading, spacing: 4) {
                Text("Qué tan parecidas deben ser").font(.subheadline.weight(.semibold))
                Slider(value: $scanner.sensitivity, in: 0...1)
                    .disabled(scanner.isScanning)
                HStack {
                    Text("Casi idénticas")
                    Spacer()
                    Text("Parecidas")
                }
                .font(.caption)
                .foregroundStyle(Theme.muted)
            }

            if scanner.isScanning {
                ProgressView(value: scanner.progress)
                    .tint(Theme.accent)
                Text(scanner.status).font(.footnote).foregroundStyle(Theme.muted)
                Button(role: .cancel) { scanner.cancel() } label: {
                    Text("Cancelar").frame(maxWidth: .infinity)
                }
                .buttonStyle(.bordered)
            } else {
                if !scanner.status.isEmpty {
                    Text(scanner.status).font(.footnote).foregroundStyle(Theme.muted)
                }
                Button { scanner.start() } label: {
                    Label(scanner.hasScanned ? "Volver a buscar" : "Buscar duplicadas",
                          systemImage: "magnifyingglass")
                        .frame(maxWidth: .infinity)
                        .fontWeight(.semibold)
                }
                .buttonStyle(.borderedProminent)
                .controlSize(.large)
                Text("Toma 1-3 minutos por cada 1,000 fotos. Deja la app abierta.")
                    .font(.caption)
                    .foregroundStyle(Theme.muted)
            }
        }
        .card()
    }

    @ViewBuilder
    private var deleteBar: some View {
        if scanner.selectedCount > 0 && !scanner.isScanning {
            Button { confirmDelete = true } label: {
                HStack {
                    Image(systemName: "trash")
                    Text("Borrar \(scanner.selectedCount) fotos · \(Fmt.bytes(scanner.selectedBytes))")
                        .fontWeight(.semibold)
                }
                .frame(maxWidth: .infinity)
                .padding()
                .background(Theme.red)
                .foregroundStyle(.white)
                .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            }
            .padding()
        }
    }
}

private struct GroupCard: View {
    @EnvironmentObject private var scanner: DuplicateScanner
    let group: PhotoGroup
    @Binding var preview: PhotoItem?

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text(group.exact ? "Duplicadas exactas" : "Fotos parecidas")
                    .font(.subheadline.weight(.semibold))
                Text("\(group.items.count)")
                    .font(.caption.weight(.bold))
                    .padding(.horizontal, 7).padding(.vertical, 2)
                    .background(Theme.cardHi).clipShape(Capsule())
                Spacer()
                Menu {
                    Button("Conservar solo la mejor") { scanner.keepOnlyBest(group: group.id) }
                    Button("Conservar todas") { scanner.keepAll(group: group.id) }
                } label: {
                    Image(systemName: "ellipsis.circle").font(.title3)
                }
            }

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(Array(group.items.enumerated()), id: \.element.id) { index, item in
                        ZStack(alignment: .topTrailing) {
                            AssetThumb(asset: item.asset, side: 112)
                                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                                .overlay(
                                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                                        .stroke(index == 0 ? Theme.accent : .clear, lineWidth: 3)
                                )
                                .opacity(item.selected ? 0.55 : 1)
                            Image(systemName: item.selected ? "trash.circle.fill" : "checkmark.circle.fill")
                                .font(.title2)
                                .foregroundStyle(item.selected ? Theme.red : Theme.green)
                                .background(Circle().fill(.black.opacity(0.4)))
                                .padding(5)
                        }
                        .overlay(alignment: .bottomLeading) {
                            if index == 0 {
                                Label("Mejor", systemImage: "crown.fill")
                                    .font(.caption2.weight(.bold))
                                    .padding(.horizontal, 6).padding(.vertical, 3)
                                    .background(Theme.accent).foregroundStyle(.black)
                                    .clipShape(Capsule())
                                    .padding(6)
                            }
                        }
                        .onTapGesture { scanner.toggle(group: group.id, item: item.id) }
                        .onLongPressGesture { preview = item }
                    }
                }
            }

            if let best = group.best {
                Text(best.reasons.isEmpty
                     ? "La primera es la que recomiendo conservar."
                     : "Recomiendo conservar la primera: \(best.reasons.joined(separator: ", ")).")
                    .font(.caption)
                    .foregroundStyle(Theme.muted)
            }
            Text("Toca una foto para marcarla o desmarcarla · mantén presionado para verla en grande")
                .font(.caption2)
                .foregroundStyle(Theme.muted.opacity(0.7))
        }
        .card()
    }
}

struct PhotoPreview: View {
    let item: PhotoItem
    @State private var image: UIImage?
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            VStack(spacing: 16) {
                if let image {
                    Image(uiImage: image).resizable().scaledToFit()
                        .clipShape(RoundedRectangle(cornerRadius: 12))
                } else {
                    ProgressView().frame(maxHeight: .infinity)
                }
                VStack(alignment: .leading, spacing: 6) {
                    Text("Puntuación: \(Int(item.score))/100").font(.headline)
                    if let date = item.asset.creationDate {
                        Text(date.formatted(date: .abbreviated, time: .shortened))
                            .foregroundStyle(Theme.muted)
                    }
                    Text("\(item.asset.pixelWidth)×\(item.asset.pixelHeight) · \(Fmt.bytes(item.bytes))")
                        .foregroundStyle(Theme.muted)
                    if !item.reasons.isEmpty {
                        Text("Destaca por: \(item.reasons.joined(separator: ", "))")
                    }
                }
                .font(.subheadline)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding()
            .background(Theme.bg)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Listo") { dismiss() } }
            }
            .task { image = await PhotoLoader.thumbnail(item.asset, side: 1600) }
        }
    }
}
