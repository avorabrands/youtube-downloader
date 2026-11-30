// Small macOS helper for the PDF and text-recognition tools.
// Built automatically by the server with: swiftc -O macos_helper.swift -o <cache>/macos_helper
//
//   macos_helper images2pdf <out.pdf> <image>...       one page per image
//   macos_helper merge <out.pdf> <in.pdf>...           join PDFs in order
//   macos_helper pdf2img <in.pdf> <outdir> <png|jpg> <dpi>
//   macos_helper ocr <image>                           prints recognized text
import AppKit
import Foundation
import PDFKit
import Vision

func fail(_ msg: String) -> Never {
    FileHandle.standardError.write((msg + "\n").data(using: .utf8)!)
    exit(1)
}

let args = CommandLine.arguments
guard args.count >= 3 else { fail("usage: macos_helper <command> ...") }

switch args[1] {
case "images2pdf":
    let doc = PDFDocument()
    for path in args[3...] {
        guard let image = NSImage(contentsOfFile: path), let page = PDFPage(image: image) else {
            fail("Couldn't read image: \((path as NSString).lastPathComponent)")
        }
        doc.insert(page, at: doc.pageCount)
    }
    guard doc.write(toFile: args[2]) else { fail("Couldn't write the PDF") }

case "merge":
    let doc = PDFDocument()
    for path in args[3...] {
        guard let src = PDFDocument(url: URL(fileURLWithPath: path)) else {
            fail("Couldn't read PDF: \((path as NSString).lastPathComponent)")
        }
        if src.isLocked { fail("\((path as NSString).lastPathComponent) is password protected") }
        for i in 0..<src.pageCount {
            if let page = src.page(at: i) { doc.insert(page, at: doc.pageCount) }
        }
    }
    guard doc.write(toFile: args[2]) else { fail("Couldn't write the PDF") }

case "pdf2img":
    guard args.count == 6, let doc = PDFDocument(url: URL(fileURLWithPath: args[2])) else {
        fail("Couldn't read that PDF")
    }
    if doc.isLocked { fail("That PDF is password protected") }
    let outdir = args[3], fmt = args[4], scale = (Double(args[5]) ?? 150) / 72.0
    let digits = String(doc.pageCount).count
    for i in 0..<doc.pageCount {
        guard let page = doc.page(at: i) else { continue }
        let box = page.bounds(for: .mediaBox)
        let w = Int(box.width * scale), h = Int(box.height * scale)
        guard let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: w, pixelsHigh: h,
                                         bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true,
                                         isPlanar: false, colorSpaceName: .deviceRGB,
                                         bytesPerRow: 0, bitsPerPixel: 0),
              let ctx = NSGraphicsContext(bitmapImageRep: rep) else { fail("Out of memory") }
        let cg = ctx.cgContext
        cg.setFillColor(NSColor.white.cgColor)
        cg.fill(CGRect(x: 0, y: 0, width: w, height: h))
        cg.scaleBy(x: scale, y: scale)
        page.draw(with: .mediaBox, to: cg)
        let type: NSBitmapImageRep.FileType = fmt == "jpg" ? .jpeg : .png
        let props: [NSBitmapImageRep.PropertyKey: Any] = fmt == "jpg" ? [.compressionFactor: 0.9] : [:]
        guard let data = rep.representation(using: type, properties: props) else { fail("Couldn't encode page") }
        let name = "page-" + String(repeating: "0", count: digits - String(i + 1).count) + String(i + 1) + "." + fmt
        try? data.write(to: URL(fileURLWithPath: outdir).appendingPathComponent(name))
    }

case "ocr":
    guard let image = NSImage(contentsOfFile: args[2]),
          let cg = image.cgImage(forProposedRect: nil, context: nil, hints: nil) else {
        fail("Couldn't read that image")
    }
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.usesLanguageCorrection = true
    request.automaticallyDetectsLanguage = true
    do { try VNImageRequestHandler(cgImage: cg).perform([request]) } catch { fail("Text recognition failed") }
    let lines = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }
    print(lines.joined(separator: "\n"))

default:
    fail("unknown command \(args[1])")
}
