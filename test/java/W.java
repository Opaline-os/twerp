package com.kingmustard.twerp;
import java.nio.file.*; import java.util.*;
/** Compares the Echo's wake word code with the trainer, window by window. Run training/export.py first. Arguments: model, reference scores, k/x.pcm */
public class W { public static void main(String[] a) throws Exception {
  byte[] b=Files.readAllBytes(Paths.get(a[2])); short[] s=new short[b.length/2]; for(int i=0;i<s.length;i++) s[i]=(short)((b[2*i]&255)|(b[2*i+1]<<8));
  List<String> r=Files.readAllLines(Paths.get(a[1])); Wake w=new Wake(Files.newInputStream(Paths.get(a[0]))); double worst=0; int k=-1; long t=System.nanoTime(); short[] c=new short[16];
  for(int i=0;i+16<=s.length;i+=16){ System.arraycopy(s,i,c,0,16); float v=w.feed(c,16); if(v>-90){ k++; if(k<r.size()) worst=Math.max(worst,Math.abs(v-Double.parseDouble(r.get(k)))); } }
  System.out.println("windows "+(k+1)+" of "+r.size()+", worst difference "+worst+", share of one PC core "+(System.nanoTime()-t)/1e9/(s.length/16000.0)); } }
