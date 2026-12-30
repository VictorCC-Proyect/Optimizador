// swift-tools-version:5.9
// Este paquete solo sirve para probar la lógica (Sources/Core) con `swift test`.
// La app se compila con XcodeGen (project.yml).
import PackageDescription

let package = Package(
    name: "JarvisCore",
    platforms: [.macOS(.v14), .iOS(.v17)],
    targets: [
        .target(name: "JarvisCore", path: "Sources/Core"),
        .testTarget(name: "JarvisCoreTests", dependencies: ["JarvisCore"], path: "Tests"),
    ]
)
