export default function UserMessage({ text, timestamp }) {
  return (
    <div className="flex justify-end mb-6 animate-slideInRight">
      <div className="max-w-md">
        <div className="bg-gradient-to-br from-indigo-500 to-indigo-600 text-white rounded-2xl rounded-tr-sm px-5 py-3 shadow-lg shadow-indigo-200 dark:shadow-indigo-900/30">
          <p className="text-sm font-medium leading-relaxed">{text}</p>
        </div>
        <p className="text-xs text-slate-400 mt-1.5 text-right">{timestamp}</p>
      </div>
    </div>
  );
}
