using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

// As in macOS SpeechWorker, the less certain detector controls the delay.
// Once a speaker resumes after a long pause, remember it for this session.
internal sealed class Turn {
    int floor,guard,held=-1,last,speech,quiet;
    public void Begin(){guard=last=speech=quiet=0;held=-1;}
    public void Heard(int at){
        if(last>0&&at-last>=4000)guard=Math.Max(guard,Math.Min(2200,(at-last)/16+100));
        last=at;
    }
    public int Delay(double acoustic,double semantic){
        if(!(acoustic>=0&&acoustic<=1&&semantic>=0&&semantic<=1))throw new InvalidDataException();
        if(Math.Max(acoustic,semantic)<0.1)held=last;
        double confidence=Math.Min(acoustic,semantic);
        int wait=held==last?3600:guard>=1000?2600:confidence>=0.9?1500:confidence>=0.65?2000:2600;
        return Math.Max(wait,Math.Max(guard,floor));
    }
    public void Finish()=>floor=Math.Max(floor,guard);
    public int Playback(double probability){
        if(probability>0.5){speech++;quiet=0;}
        else if(++quiet>=6||speech<3)speech=0;
        return speech;
    }
    // Require review on any disagreement beyond case, accents, punctuation
    // and spacing. Preserve amounts, signs, separators and percentages.
    public static bool Review(string first,string final){
        static string Normal(string text){
            string folded=Regex.Replace(text.Normalize(NormalizationForm.FormD).ToLowerInvariant(),@"\p{Mn}","");
            return string.Join(" ",Regex.Matches(folded,@"[+−\-€$£]?\s*\d+(?:[.,:]\d+)*\s*[%€$£]?|[\p{L}']+")
                .Select(m=>Regex.Replace(m.Value,@"\s","")));
        }
        return string.IsNullOrWhiteSpace(first)||string.IsNullOrWhiteSpace(final)||Normal(first)!=Normal(final);
    }
    public static void Check(){
        var turn=new Turn();
        if(turn.Delay(.99,.95)!=1500||turn.Delay(.99,.4)!=2600)throw new InvalidOperationException();
        turn.Heard(100);
        if(turn.Delay(.02,.01)!=3600||turn.Delay(1,1)!=3600)throw new InvalidOperationException();
        turn.Heard(17000);
        if(turn.Delay(1,1)!=2600||!Review("20","-20")||Review("lunes.","Lunes"))throw new InvalidOperationException();
        for(int i=1;i<=16;i++)if(turn.Playback(.9)!=i)throw new InvalidOperationException();
    }
}
